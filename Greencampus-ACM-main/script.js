
let users = JSON.parse(localStorage.getItem("gc_users") || "[]");
let issues = [];
let currentUser = JSON.parse(sessionStorage.getItem("gc_user") || "null");
let isRegister = false;

const ADMIN_PASSWORD = "Admin@123";

const $ = id => document.getElementById(id);

// AUTHENTICATION

function setAuthMode(register) {
    isRegister = register;

    $("authTitle").textContent = register ? "Create Account" : "Welcome Back";
    $("authButton").textContent = register ? "Register" : "Login";
    $("nameField").classList.toggle("hidden", !register);
    $("roleField").classList.toggle("hidden", !register);

    $("switchText").innerHTML = register
        ? 'Already have an account? <a href="#" id="switchAuth">Login</a>'
        : 'Don\'t have an account? <a href="#" id="switchAuth">Register</a>';

    $("authMessage").textContent = "";
}

document.addEventListener("click", event => {
    if (event.target.id === "switchAuth") {
        event.preventDefault();
        setAuthMode(!isRegister);
    }
});

function showAuth() {
    $("authSection").classList.remove("hidden");
    $("appSection").classList.add("hidden");
    document.body.classList.add("login-screen");
}

function showApp() {
    $("authSection").classList.add("hidden");
    $("appSection").classList.remove("hidden");
    document.body.classList.remove("login-screen");

    $("welcomeUser").textContent =
        `Welcome, ${currentUser.name} (${currentUser.role})`;

    showPage("dashboard");
}

function saveUsers() {
    localStorage.setItem("gc_users", JSON.stringify(users));
}

// REGISTER AND LOGIN

$("authForm").addEventListener("submit", event => {
    event.preventDefault();

    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;
    const name = $("name").value.trim();
    const role = $("role").value;

    if (isRegister) {

        if (!name) {
            $("authMessage").textContent = "Please enter your name.";
            return;
        }

        // Only the fixed password is accepted for administrator registration
        if (role === "admin" && password !== ADMIN_PASSWORD) {
            $("authMessage").textContent =
                "Invalid administrator password!";
            return;
        }

        if (users.some(user => user.email === email)) {
            $("authMessage").textContent =
                "Email already registered.";
            return;
        }

        users.push({
            name,
            email,
            password,
            role
        });

        saveUsers();

        $("authForm").reset();
        setAuthMode(false);

        $("authMessage").textContent =
            "Registration successful. Please log in.";

        return;
    }

    // LOGIN
    const user = users.find(
        item => item.email === email &&
                item.password === password
    );

    if (!user) {
        $("authMessage").textContent =
            "Invalid email or password.";
        return;
    }

    // Administrator password verification
    if (user.role === "admin" && password !== ADMIN_PASSWORD) {
        $("authMessage").textContent =
            "Invalid administrator password!";
        return;
    }

    currentUser = {
        name: user.name,
        email: user.email,
        role: user.role
    };

    sessionStorage.setItem(
        "gc_user",
        JSON.stringify(currentUser)
    );

    showApp();
});

// LOGOUT

function logout() {
    currentUser = null;
    sessionStorage.removeItem("gc_user");
    showAuth();
}

// PAGE NAVIGATION

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
    });

    $(pageId).classList.remove("hidden");

    if (pageId === "dashboard" || pageId === "issues") {
        loadIssues();
    }
}

// LOAD REPORTS FROM BACKEND

async function loadIssues() {
    try {
        const response = await fetch("/api/reports");

        if (!response.ok) {
            throw new Error("Could not load reports");
        }

        issues = await response.json();

        renderDashboard();
        renderIssues();

    } catch (error) {
        console.error(error);
    }
}

// STUDENT SUBMITS REPORT

$("issueForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) return;

    const photo = $("issuePhoto").files[0];

    if (!photo) {
        $("reportMessage").textContent =
            "Please upload an issue photo.";
        return;
    }

    const reportData = new FormData();

    reportData.append("reporterName", currentUser.name);
    reportData.append("reporterEmail", currentUser.email);
    reportData.append("title", $("issueTitle").value.trim());
    reportData.append("category", $("category").value);
    reportData.append("location", $("location").value.trim());
    reportData.append("description", $("description").value.trim());
    reportData.append("image", photo);

    try {
        const response = await fetch("/api/reports", {
            method: "POST",
            body: reportData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        $("reportMessage").textContent =
            "Report submitted successfully!";

        $("issueForm").reset();

        await loadIssues();

    } catch (error) {
        $("reportMessage").textContent =
            error.message || "Unable to submit report.";
    }
});

// DASHBOARD

function renderDashboard() {
    $("totalCount").textContent = issues.length;

    $("pendingCount").textContent =
        issues.filter(i => i.status === "Pending").length;

    $("progressCount").textContent =
        issues.filter(i => i.status === "In Progress").length;

    $("resolvedCount").textContent =
        issues.filter(i => i.status === "Resolved").length;

    const categories = [
        "Water Leakage",
        "Electricity Wastage",
        "Waste Management",
        "Green Space Maintenance",
        "Other Environmental Issue"
    ];

    $("categoryStats").innerHTML = categories.map(category => {
        const count = issues.filter(i => i.category === category).length;

        const percent = issues.length
            ? count / issues.length * 100
            : 0;

        return `
            <p>
                <strong>${escapeHTML(category)}</strong> — ${count}
                <div class="bar">
                    <span style="width:${percent}%"></span>
                </div>
            </p>
        `;
    }).join("");
}

// HTML SAFETY

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// VIEW ISSUES

function renderIssues() {
    if (!currentUser) return;

    const search = $("searchInput").value.toLowerCase();
    const category = $("filterCategory").value;
    const status = $("filterStatus").value;

    const visible = issues.filter(issue => {

        const matchesSearch =
            String(issue.title || "").toLowerCase().includes(search) ||
            String(issue.location || "").toLowerCase().includes(search);

        const matchesCategory =
            !category || issue.category === category;

        const matchesStatus =
            !status || issue.status === status;

        const matchesUser =
            currentUser.role === "admin" ||
            issue.reporterEmail === currentUser.email ||
            issue.reporterName === currentUser.name;

        return matchesSearch &&
            matchesCategory &&
            matchesStatus &&
            matchesUser;
    });

    if (!visible.length) {
        $("issueList").innerHTML =
            "<p>No matching reports found.</p>";
        return;
    }

    $("issueList").innerHTML = visible.map(issue => `
        <div class="issue-card">

            <h3>${escapeHTML(issue.title)}</h3>

            <p><strong>Category:</strong>
                ${escapeHTML(issue.category)}</p>

            <p><strong>Location:</strong>
                ${escapeHTML(issue.location)}</p>

            <p><strong>Description:</strong>
                ${escapeHTML(issue.description)}</p>

            <p><strong>Reported by:</strong>
                ${escapeHTML(issue.reporterName)}</p>

            <p><strong>Original Issue Photo:</strong></p>

            ${issue.image
                ? `<img src="${escapeHTML(issue.image)}"
                    width="180" alt="Issue photo">`
                : "No issue photo"}

            <p><strong>Status:</strong>
                ${escapeHTML(issue.status)}</p>

            ${issue.adminImage ? `
                <p><strong>Resolved Issue Photo:</strong></p>
                <img src="${escapeHTML(issue.adminImage)}"
                    width="180" alt="Resolved issue photo">
            ` : ""}

            <p><strong>Date:</strong>
                ${escapeHTML(issue.createdAt)}</p>

            ${currentUser.role === "admin" &&
              issue.status !== "Resolved" ? `
                <div class="admin-resolution">

                    <label>Upload Resolved Issue Photo</label>

                    <input type="file"
                        id="adminImage-${escapeHTML(issue.id)}"
                        accept="image/*">

                    <button type="button"
                        onclick="resolveIssue('${escapeHTML(issue.id)}')">
                        Mark as Resolved
                    </button>

                </div>
            ` : ""}

        </div>
    `).join("");
}

// ADMIN ONLY: RESOLVE ISSUE

async function resolveIssue(id) {

    if (!currentUser || currentUser.role !== "admin") {
        alert("Access denied! Only administrators can resolve issues.");
        return;
    }

    const photoInput = $(`adminImage-${id}`);

    if (!photoInput || !photoInput.files[0]) {
        alert("Please select the resolved issue photo.");
        return;
    }

    const formData = new FormData();
    formData.append("adminImage", photoInput.files[0]);

    try {
        const response = await fetch(
            `/api/reports/${encodeURIComponent(id)}/resolve`,
            {
                method: "PUT",
                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        alert("Issue resolved successfully!");

        await loadIssues();

    } catch (error) {
        alert(error.message || "Unable to resolve issue.");
    }
}

// SEARCH AND FILTER

["searchInput", "filterCategory", "filterStatus"].forEach(id => {
    $(id).addEventListener("input", renderIssues);
    $(id).addEventListener("change", renderIssues);
});

// CHECK LOGIN SESSION

if (currentUser && users.some(u => u.email === currentUser.email)) {

    const user = users.find(u => u.email === currentUser.email);

    currentUser = {
        name: user.name,
        email: user.email,
        role: user.role
    };

    showApp();

} else {

    currentUser = null;
    sessionStorage.removeItem("gc_user");
    showAuth();
}
