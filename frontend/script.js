const WEBHOOK_URL = "https://raneem88.app.n8n.cloud/webhook/career-match";

let currentAnalysis = null;

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("cvForm");
    const downloadBtn = document.getElementById("downloadReport");

    if (form) {
        form.addEventListener("submit", analyzeCV);
    }

    if (downloadBtn) {
        downloadBtn.addEventListener("click", downloadReport);
    }
});

async function analyzeCV(event) {
    event.preventDefault();

    const fileInput = document.getElementById("cvFile");
    const roleInput = document.getElementById("jobRole");
    const analyzeBtn = document.getElementById("analyzeBtn");
    const loading = document.getElementById("loading");
    const errorMessage = document.getElementById("errorMessage");
    const results = document.getElementById("results");

    const file = fileInput.files[0];
    const role = roleInput.value;

    errorMessage.style.display = "none";
    results.style.display = "none";

    if (!file) {
        showError("Please upload your CV first.");
        return;
    }

    if (file.type !== "application/pdf") {
        showError("Please upload a PDF file.");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showError("File size must be less than 5MB.");
        return;
    }

    const formData = new FormData();
    formData.append("cv", file);
    formData.append("jobRole", role);

    loading.style.display = "block";
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = "Analyzing...";

    try {
        const response = await fetch(WEBHOOK_URL, {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            throw new Error("Something went wrong. Please try again.");
        }

        const data = await response.json();
        const report = normalizeResponse(data);

        if (!report || typeof report !== "object") {
            throw new Error("Invalid analysis response.");
        }

        currentAnalysis = report;

        displayResults(report);

        results.style.display = "block";
        results.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Analysis Error:", error);
        showError(error.message || "Unable to analyze your CV.");
    } finally {
        loading.style.display = "none";
        analyzeBtn.disabled = false;
        analyzeBtn.textContent = "Analyze My CV";
    }
}

function normalizeResponse(data) {
    let report = Array.isArray(data)
        ? (data[0]?.json || data[0])
        : data;

    if (report?.body) {
        report = report.body;
    }

    if (typeof report === "string") {
        report = JSON.parse(report);
    }

    if (report?.analysis) {
        let analysis = report.analysis;

        if (typeof analysis === "string") {
            analysis = extractJSON(analysis);
        } else if (analysis?.text) {
            analysis = extractJSON(analysis.text);
        }

        if (analysis && typeof analysis === "object") {
            report = analysis;
        }
    }

    return report;
}

function extractJSON(text) {
    const cleaned = text
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

    return JSON.parse(cleaned);
}

function displayResults(data) {
    document.getElementById("cvScore").textContent =
        `${data.cvScore ?? 0}%`;

    document.getElementById("matchScore").textContent =
        `${data.bestMatchScore ?? 0}%`;

    const skills = data.cvAnalysis?.skills || [];

    document.getElementById("skillsCount").textContent =
        skills.length;

    displayCandidate(data.cvAnalysis || {});
    displaySkills(skills);
    displayJobs(data.jobs || []);
    displaySkillAnalysis(skills, data.missingSkills || []);
    displayRoadmap(data.learningRoadmap || []);
    displayRecommendations(data.recommendations || []);
}

function displayCandidate(candidate) {
    const container = document.getElementById("candidateInfo");

    container.innerHTML = `
        <div class="info-item">
            <strong>Name</strong>
            <span>${escapeHTML(candidate.name || "Not specified")}</span>
        </div>

        <div class="info-item">
            <strong>Education</strong>
            <span>${escapeHTML(candidate.education || "Not specified")}</span>
        </div>

        <div class="info-item">
            <strong>Experience</strong>
            <span>${escapeHTML(candidate.experience || "Not specified")}</span>
        </div>
    `;
}

function displaySkills(skills) {
    const container = document.getElementById("skillsList");

    container.innerHTML = "";

    if (!skills.length) {
        container.textContent = "No skills found.";
        return;
    }

    skills.forEach(skill => {
        const tag = document.createElement("span");
        tag.className = "skill-tag";
        tag.textContent = getText(skill);
        container.appendChild(tag);
    });
}

function displayJobs(jobs) {
    const container = document.getElementById("jobsList");

    container.innerHTML = "";

    if (!jobs.length) {
        container.textContent = "No job matches found.";
        return;
    }

    jobs.forEach(job => {
        const card = document.createElement("div");
        card.className = "job-card";

        card.innerHTML = `
            <h3>${escapeHTML(job.title || "Suggested Role")}</h3>

            <p class="company">
                ${escapeHTML(job.company || "Suggested Company")}
            </p>

            <div class="match-score">
                Match: ${escapeHTML(job.matchScore ?? 0)}%
            </div>

            <p>
                ${escapeHTML(job.reason || job.description || "Based on your CV skills.")}
            </p>
        `;

        container.appendChild(card);
    });
}

function displaySkillAnalysis(currentSkills, missingSkills) {
    const container = document.getElementById("skillAnalysis");

    if (!container) return;

    container.innerHTML = `
        <div class="current-skills">
            <h3>Skills You Have</h3>
            <div id="currentSkillsList"></div>
        </div>

        <div class="missing-skills">
            <h3>Skills to Improve</h3>
            <div id="missingSkillsList"></div>
        </div>
    `;

    const currentContainer = document.getElementById("currentSkillsList");
    const missingContainer = document.getElementById("missingSkillsList");

    currentSkills.forEach(skill => {
        const tag = document.createElement("span");
        tag.className = "skill-tag";
        tag.textContent = getText(skill);
        currentContainer.appendChild(tag);
    });

    if (!currentSkills.length) {
        currentContainer.textContent = "No skills found.";
    }

    missingSkills.forEach(skill => {
        const tag = document.createElement("span");
        tag.className = "skill-tag missing";
        tag.textContent = getText(skill);
        missingContainer.appendChild(tag);
    });

    if (!missingSkills.length) {
        missingContainer.textContent = "No missing skills identified.";
    }
}

function displayRoadmap(roadmap) {
    const container = document.getElementById("learningRoadmap");

    if (!container) return;

    container.innerHTML = "";

    if (!roadmap.length) {
        container.textContent = "No learning roadmap available.";
        return;
    }

    roadmap.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "roadmap-card";

        card.innerHTML = `
            <h3>${index + 1}. ${escapeHTML(item.title || item.skill || "Learning Step")}</h3>

            <p>
                ${escapeHTML(item.description || item.action || "")}
            </p>

            <span>
                ${escapeHTML(item.duration || "Duration not specified")}
            </span>
        `;

        container.appendChild(card);
    });
}

function displayRecommendations(recommendations) {
    const container = document.getElementById("recommendations");

    container.innerHTML = "";

    if (!recommendations.length) {
        container.textContent = "No recommendations available.";
        return;
    }

    recommendations.forEach(item => {
        const paragraph = document.createElement("p");
        paragraph.textContent = "✓ " + getText(item);
        container.appendChild(paragraph);
    });
}

function downloadReport() {
    if (!currentAnalysis) {
        showError("Please analyze your CV first.");
        return;
    }

    const data = currentAnalysis;
    const candidate = data.cvAnalysis || {};

    const reportText = `
CAREERMATCH AI
CV ANALYSIS REPORT
================================

CV SCORE: ${data.cvScore ?? 0}%

BEST JOB MATCH: ${data.bestMatchScore ?? 0}%

CANDIDATE INFORMATION
--------------------------------
Name: ${candidate.name || "Not specified"}
Education: ${candidate.education || "Not specified"}
Experience: ${candidate.experience || "Not specified"}

SKILLS
--------------------------------
${formatList(candidate.skills)}

MISSING SKILLS
--------------------------------
${formatList(data.missingSkills)}

JOB MATCHES
--------------------------------
${(data.jobs || []).map(job =>
    `${job.title || "Role"} - ${job.company || "Company"} (${job.matchScore ?? 0}%)
Reason: ${job.reason || job.description || "Not specified"}`
).join("\n\n")}

LEARNING ROADMAP
--------------------------------
${(data.learningRoadmap || []).map(item =>
    `${item.title || item.skill || "Step"}
${item.description || item.action || ""}
Duration: ${item.duration || "Not specified"}`
).join("\n\n")}

RECOMMENDATIONS
--------------------------------
${formatList(data.recommendations)}

================================
Generated by CareerMatch AI
`;

    const blob = new Blob([reportText], {
        type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "CareerMatch_AI_Report.txt";
    link.click();

    URL.revokeObjectURL(url);
}

function formatList(items) {
    if (!items || !items.length) {
        return "No information available.";
    }

    return items.map(item => "- " + getText(item)).join("\n");
}

function getText(item) {
    if (typeof item === "string") {
        return item;
    }

    if (item && typeof item === "object") {
        return item.title || item.name || item.skill || item.description || JSON.stringify(item);
    }

    return String(item ?? "");
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function showError(message) {
    const errorMessage = document.getElementById("errorMessage");

    errorMessage.textContent = message;
    errorMessage.style.display = "block";
}
const cvFileInput = document.getElementById("cvFile");
const fileName = document.getElementById("fileName");

cvFileInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) {
        fileName.textContent = "No file selected";
        return;
    }

    if (file.type !== "application/pdf") {
        alert("Please select a PDF file.");
        this.value = "";
        fileName.textContent = "No file selected";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("File must be less than 5 MB.");
        this.value = "";
        fileName.textContent = "No file selected";
        return;
    }

    fileName.textContent = "Selected: " + file.name;
});