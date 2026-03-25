// ==========================================
// SECTION 1: Variables & Constants
// ==========================================
let currentUser = null;
const STORAGE_KEY = 'ipt_demo_v1';


// ==========================================
// SECTION 2: Utility Functions
// ==========================================

function showToast(message, type = 'info') { 
    const toastEl = document.getElementById('liveToast');
    const toastStyling = document.getElementById('toast-styling');
    if (!toastEl) return;
    const colors = { success: { bg: 'bg-success', text: 'text-white', icon: '✅' }, danger: { bg: 'bg-danger', text: 'text-white', icon: '❌' }, info: { bg: 'bg-info', text: 'text-dark', icon: '⚠️' } };
    const config = colors[type] || colors.info;
    toastStyling.className = `d-flex align-items-center p-1 rounded ${config.bg} ${config.text}`;
    document.getElementById('toast-message').innerText = message;
    document.getElementById('toast-icon').innerText = config.icon;
    new bootstrap.Toast(toastEl, { delay: 3000 }).show();
}

/**
 * navigateTo(hash): Requirement - Updates window.location.hash 
 */
function navigateTo(hash) {
    window.location.hash = hash;
}

/**
 * getAuthHeader(): Requirement Step 2
 * Grabs the token and formats it for the server.
 */
function getAuthHeader() {
    const token = sessionStorage.getItem('authToken'); 
    // Returns the "Bearer" format the backend middleware expects 
    return token ? { Authorization: `Bearer ${token}` } : {}; 
}

/**
 * loadFromStorage(): Parses localStorage and seeds initial data if missing 
 */
function loadFromStorage() {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
        window.db = JSON.parse(data);
    } else {
        // Seeds with initial data
        window.db = {
            accounts: [
                { id: 1, firstName: 'Admin', lastName: 'User', email: 'admin@example.com', password: 'Password123!', role: 'admin', verified: true }
            ],
            employees: [],
            departments: [
                { name: 'Engineering', desc: 'Software team' },
                { name: 'HR', desc: 'Human Resources' }
            ],
            requests: []
        };
        saveToStorage();
    }
}

function saveToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.db));
}


// ==========================================
// SECTION 3: Auth State Management
// ==========================================

function setAuthState(isAuth, user = null) {
    const body = document.body;
    const navName = document.getElementById('nav-user-name'); 
    
    currentUser = user; 
    if (isAuth && user) {
        body.classList.replace('not-authenticated', 'authenticated'); 
        if (user.role === 'admin') body.classList.add('is-admin'); 
        if (navName) navName.innerText = user.role === 'admin' ? "Admin" : user.firstName; 
    } else {
        body.classList.replace('authenticated', 'not-authenticated'); 
        body.classList.remove('is-admin');
        if (navName) navName.innerText = "User";
        currentUser = null;
    }
}

function handleLogout() {
    // Requirement: Clear the new session token
    sessionStorage.removeItem('authToken');
    
    // Clear the old localStorage token for compatibility 
    localStorage.removeItem('auth_token'); 
    
    setAuthState(false);
    showToast("Logged out successfully", "info");
    document.getElementById('login-form').reset();
    navigateTo('#/login'); 
}

function handleRouting() {
    const hash = window.location.hash || '#/'; 
    
    if (hash === '#/logout') {
        handleLogout();
        return;
    }

    // Reverse Bouncer: Redirect away from login/register if already authenticated 
    if (currentUser && (hash === '#/login' || hash === '#/register')) {
        navigateTo('#/profile');
        return;
    }

    const pages = document.querySelectorAll('.page');
    pages.forEach(p => p.classList.remove('active'));

    const routeMap = {
        '#/': 'home-page',
        '#/login': 'login-page',
        '#/register': 'register-page',
        '#/verify-email': 'verify-email-page',
        '#/profile': 'profile-page',
        '#/employees': 'employees-page',
        '#/accounts': 'accounts-page',
        '#/departments': 'departments-page',
        '#/requests': 'requests-page'
    };

    const targetId = routeMap[hash] || 'home-page';
    const targetElement = document.getElementById(targetId);
    
    if (targetElement) {
        // Protection Logic 
        const adminPages = ['#/employees', '#/accounts', '#/departments'];
        const userPages = ['#/profile', '#/requests'];

        if (userPages.includes(hash) && !currentUser) {
            navigateTo('#/login');
            return;
        }
        
        if (adminPages.includes(hash) && (!currentUser || currentUser.role !== 'admin')) {
            navigateTo('#/');
            return;
        }

        targetElement.classList.add('active'); 

        // Trigger Renderers
        if (hash === '#/profile') renderProfile();
        if (hash === '#/accounts') renderAccountsList(); 
        if (hash === '#/departments') renderDepartments();
        if (hash === '#/employees') renderEmployeesTable(); 
        if (hash === '#/requests' || hash === '#/admin-requests') {
            renderRequests();
        }
    }
}


// ==========================================
// SECTION 4: Auth Actions
// ==========================================

async function login(username, password) {
    try {
        const response = await fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            sessionStorage.setItem('authToken', data.token);
            setAuthState(true, { firstName: data.user.firstName, lastName: data.user.lastName, email: data.user.username, role: data.user.role });
            showToast(`Welcome back, ${data.user.firstName}!`, "success");
            navigateTo('#/profile');
        } else {
            showToast('Login failed: ' + data.error, "danger");
        }
    } catch (err) {
        showToast('Network error: Is the server running?', "danger");
    }
}

function simulateVerification() {
    const email = localStorage.getItem('unverified_email');
    
    if (!email) {
        showToast("No pending registration found.", "danger");
        return;
    }

    // This part bridges the gap so the login page knows who you are
    window.db.accounts.push({
        email: email,
        verified: true,
        role: 'user'
    });
    
    saveToStorage(); // <-- This will now work!
    
    showToast("Email verified locally!", "success"); // This shows the notification
    
    setTimeout(() => {
        navigateTo('#/login'); // Moves you to the next step
    }, 500); 
}


// ==========================================
// SECTION 5: Render Functions
// ==========================================

function renderProfile() { 
    const container = document.getElementById('profile-page');
    if (!currentUser) return;
    container.innerHTML = `
        <h3>My Profile</h3>
        <div class="card shadow-sm" style="max-width: 500px;">
            <div class="card-body">
                <h5 class="card-title fw-bold">${currentUser.firstName} ${currentUser.lastName}</h5>
                <p><strong>Email:</strong> ${currentUser.email}<br>
                <strong>Role:</strong> ${currentUser.role}</p>
                <button class="btn btn-outline-primary btn-sm" onclick="showToast('Feature not implemented yet', 'info')">Edit Profile</button>
            </div>
        </div>`; 
}

async function renderAccountsList() {
    const tbody = document.getElementById('accounts-table-body');
    if (!tbody) return;

    try {
        const response = await fetch('http://localhost:3000/api/admin/accounts', {
            headers: getAuthHeader() // This proves you are an admin
        });
        
        const serverUsers = await response.json();

        tbody.innerHTML = serverUsers.map(acc => `
            <tr>
                <td>${acc.firstName} ${acc.lastName}</td> <td>${acc.username}</td>
                <td><span class="badge bg-info">${acc.role}</span></td>
                <td>✅</td>
                <td>
                    <button class="btn btn-sm btn-outline-danger">Delete</button>
                </td>
            </tr>`).join('');
    } catch (err) {
        console.error("Failed to fetch server users");
    }
}

function renderDepartments() { 
    const tableBody = document.getElementById('dept-list-body');
    if (!tableBody) return;
    tableBody.innerHTML = window.db.departments.map((dept, index) => `
        <tr>
            <td>${dept.name}</td>
            <td>${dept.desc}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary me-1" onclick="editDepartment(${index})">Edit</button>
                <button class="btn btn-sm btn-outline-danger" onclick="removeDepartment(${index})">Delete</button>
            </td>
        </tr>`).join(''); 
}

function renderEmployeesTable() { 
    const tbody = document.getElementById('employees-table-body');
    if (!tbody) return;
    if (window.db.employees.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-3">No employees.</td></tr>'; 
        return;
    }
    tbody.innerHTML = window.db.employees.map(emp => `
        <tr>
            <td>${emp.id}</td>
            <td>${emp.email}</td>
            <td>${emp.position}</td>
            <td><span class="badge bg-secondary">${emp.dept}</span></td>
            <td>
                <button class="btn btn-sm btn-outline-primary me-1" onclick="editEmployee('${emp.id}')">Edit</button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteEmployee('${emp.id}')">Remove</button>
            </td>
        </tr>`).join(''); 
}

function renderRequests() {
    const title = document.getElementById('requests-page-title');
    const tableHeader = document.getElementById('requests-table-header');
    const tableBody = document.getElementById('requests-table-body');
    const btnNew = document.getElementById('btn-new-request');
    const container = document.getElementById('requests-table-container');
    const emptyView = document.getElementById('empty-requests-view');

    if (!currentUser || !tableBody) return;

    const isAdmin = currentUser.role === 'admin';
    
    // 1. Adaptive UI
    title.innerText = isAdmin ? "Manage User Requests" : "My Requests";
    btnNew.style.display = isAdmin ? "none" : "block";

    // 2. Adaptive Headers
    tableHeader.innerHTML = `
        ${isAdmin ? '<th>Employee</th>' : ''}
        <th>Date</th>
        <th>Type</th>
        <th>Items</th>
        <th>Status</th>
        ${isAdmin ? '<th>Actions</th>' : ''}
    `;

    // 3. Filter Data (Using the local db for this prototype)
    const displayData = isAdmin 
        ? window.db.requests 
        : window.db.requests.filter(r => r.employeeEmail === currentUser.email);

    if (displayData.length === 0) {
        container.style.display = 'none';
        emptyView.style.display = 'block';
        return;
    }

    container.style.display = 'block';
    emptyView.style.display = 'none';

    // 4. Render adaptive rows
    tableBody.innerHTML = displayData.map(req => {
        const items = req.items.map(i => `${i.name} (${i.qty})`).join(', ');
        const badge = req.status === 'Approved' ? 'bg-success' : req.status === 'Rejected' ? 'bg-danger' : 'bg-warning text-dark';
        
        return `
            <tr>
                ${isAdmin ? `<td><strong>${req.employeeEmail}</strong></td>` : ''}
                <td>${req.date}</td>
                <td>${req.type}</td>
                <td><small>${items}</small></td>
                <td><span class="badge ${badge}">${req.status}</span></td>
                ${isAdmin ? `
                    <td>
                        ${req.status === 'Pending' ? `
                            <button class="btn btn-sm btn-success me-1" onclick="updateRequestStatus(${req.id}, 'Approved')">Approve</button>
                            <button class="btn btn-sm btn-danger" onclick="updateRequestStatus(${req.id}, 'Rejected')">Reject</button>
                        ` : '<span class="text-muted small">Processed</span>'}
                    </td>
                ` : ''}
            </tr>`;
    }).join('');
}


function updateRequestStatus(id, newStatus) {
    const req = window.db.requests.find(r => r.id === id);
    if (req) {
        req.status = newStatus;
        saveToStorage(); // Sync to localStorage
        renderRequests(); // Refresh the UI
        showToast(`Request ${newStatus}!`, "info");
    }
}


// ==========================================
// SECTION 6: CRUD Helper Functions
// ==========================================

// --- Accounts ---
function toggleAccountForm() { 
    const container = document.getElementById('account-form-container');
    container.classList.toggle('d-none');
    if (container.classList.contains('d-none')) {
        document.getElementById('account-form').reset();
        delete document.getElementById('account-form').dataset.editingId;
    }
}

function editAccount(id) { 
    const acc = window.db.accounts.find(a => a.id === id);
    if (!acc) return;
    document.getElementById('acc-firstname').value = acc.firstName;
    document.getElementById('acc-lastname').value = acc.lastName;
    document.getElementById('acc-email').value = acc.email;
    document.getElementById('acc-role').value = acc.role;
    document.getElementById('acc-verified').checked = acc.verified;
    document.getElementById('account-form').dataset.editingId = id;
    if (document.getElementById('account-form-container').classList.contains('d-none')) toggleAccountForm();
}

function resetPassword(id) {
    if (currentUser && id === currentUser.id) return showToast("Cannot reset own password here.", "info");
    const newPassword = prompt("Enter new password (min 6 characters):");
    if (newPassword && newPassword.length >= 6) { 
        const acc = window.db.accounts.find(a => a.id === id);
        if (acc) {
            acc.password = newPassword;
            saveToStorage();
            showToast("Password updated!", "success");
        }
    } else if (newPassword !== null) {
        showToast("Error: Minimum 6 characters required.", "danger");
    }
}

function deleteAccount(id) {
    if (currentUser && id === currentUser.id) return showToast("Cannot delete yourself!", "danger"); 
    if (confirm("Delete this account?")) { 
        window.db.accounts = window.db.accounts.filter(a => a.id !== id);
        saveToStorage();
        renderAccountsList();
        showToast("Account removed", "info");
    }
}

// --- Departments ---
function toggleDeptForm() {
    const container = document.getElementById('dept-form-container');
    container.classList.toggle('d-none');
    if (container.classList.contains('d-none')) {
        document.getElementById('dept-form').reset();
        delete document.getElementById('dept-form').dataset.editIndex;
    }
}

function editDepartment(index) {
    const dept = window.db.departments[index];
    document.getElementById('new-dept-name').value = dept.name;
    document.getElementById('new-dept-desc').value = dept.desc;
    document.getElementById('dept-form').dataset.editIndex = index;
    if (document.getElementById('dept-form-container').classList.contains('d-none')) toggleDeptForm();
}

function removeDepartment(index) {
    if (confirm("Remove department?")) {
        window.db.departments.splice(index, 1);
        saveToStorage();
        renderDepartments();
        showToast("Department removed", "info");
    }
}

// --- Employees ---
function toggleEmployeeForm() { 
    const container = document.getElementById('employee-form-container');
    container.classList.toggle('d-none');
    if (!container.classList.contains('d-none')) {
        document.getElementById('emp-dept').innerHTML = window.db.departments.map(d => `<option value="${d.name}">${d.name}</option>`).join(''); 
    } else {
        document.getElementById('employee-form').reset();
        delete document.getElementById('employee-form').dataset.editId;
    }
}

function editEmployee(id) {
    const emp = window.db.employees.find(e => e.id === id);
    document.getElementById('emp-id').value = emp.id;
    document.getElementById('emp-email').value = emp.email;
    document.getElementById('emp-position').value = emp.position;
    document.getElementById('emp-hire-date').value = emp.hireDate;
    document.getElementById('employee-form').dataset.editId = id;
    if (document.getElementById('employee-form-container').classList.contains('d-none')) toggleEmployeeForm();
    document.getElementById('emp-dept').value = emp.dept;
}

function deleteEmployee(id) {
    if (confirm("Remove employee record?")) {
        window.db.employees = window.db.employees.filter(e => e.id !== id);
        saveToStorage();
        renderEmployeesTable();
        showToast("Employee removed", "info");
    }
}


// ==========================================
// SECTION 7: All Event Listeners
// ==========================================

// --- Login Form ---
const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        await login(username, password);
    });
}

// --- Register Form ---
// const regForm = document.getElementById('register-form');
// if (regForm) {
//     regForm.addEventListener('submit', (e) => {
//         e.preventDefault();
//         const email = document.getElementById('reg-email').value;
//         if (window.db.accounts.find(a => a.email === email)) { 
//             return showToast("Email already exists!", "danger");
//         }
//         window.db.accounts.push({ 
//             id: Date.now(),
//             firstName: document.getElementById('reg-firstname').value,
//             lastName: document.getElementById('reg-lastname').value,
//             email: email,
//             password: document.getElementById('reg-password').value,
//             role: 'user', 
//             verified: false 
//         });
//         saveToStorage();
//         localStorage.setItem('unverified_email', email); 
//         navigateTo('#/verify-email'); 
//     });
// }

const regForm = document.getElementById('register-form');
if (regForm) {
    regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // 1. Grab the name values from the input fields
        const username = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const firstName = document.getElementById('reg-firstname').value; // Add this
        const lastName = document.getElementById('reg-lastname').value;   // Add this

        try {
            const response = await fetch('http://localhost:3000/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    username: username, 
                    password: password,
                    firstName: firstName, // 2. SEND THE NAME TO THE SERVER
                    lastName: lastName,   // 2. SEND THE NAME TO THE SERVER
                    role: 'user' 
                })
            });

            const data = await response.json();

            if (response.ok) {
                showToast("User created on Server!", "success");
                renderAccountsList(); // This fetches the new list from the server
            } else {
                showToast('Registration failed: ' + data.error, "danger");
            }
        } catch (err) {
            showToast('Network error', "danger");
        }
    });
}

// --- Account Form ---
// --- Account Form (Admin Add/Edit) ---
const accForm = document.getElementById('account-form');
if (accForm) {
    accForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const editingId = e.target.dataset.editingId;

        // DATA PREPARATION
        const firstName = document.getElementById('acc-firstname').value;
        const lastName = document.getElementById('acc-lastname').value;
        const emailValue = document.getElementById('acc-email').value;
        const passwordValue = document.getElementById('acc-password').value || "Password123!";
        const roleValue = document.getElementById('acc-role').value;

        if (editingId) {
            // Local Edit Logic (Keep as is for now)
            const index = window.db.accounts.findIndex(a => a.id == editingId);
            window.db.accounts[index] = { ...window.db.accounts[index], firstName, lastName, email: emailValue, role: roleValue };
            saveToStorage();
            showToast("Account updated locally!", "success");
            renderAccountsList();
            toggleAccountForm();
        } else {
            // CREATE NEW USER ON SERVER
            try {
                const response = await fetch('http://localhost:3000/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        username: emailValue,   // MUST be 'username' for server.js
                        password: passwordValue,
                        firstName: firstName,
                        lastName: lastName,
                        role: roleValue 
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    showToast("User created on Server!", "success");
                    // Important: Reset form and hide it
                    toggleAccountForm();
                    // Refresh the table so it fetches the new list from the server
                    await renderAccountsList(); 
                } else {
                    showToast("Error: " + data.error, "danger");
                }
            } catch (err) {
                showToast("Network error: Is the server running?", "danger");
            }
        }
    });
}

// --- Department Form ---
const dForm = document.getElementById('dept-form');
if (dForm) {
    dForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('new-dept-name').value;
        const desc = document.getElementById('new-dept-desc').value;
        const editIndex = e.target.dataset.editIndex;

        if (editIndex !== undefined) {
            window.db.departments[editIndex] = { name, desc };
            showToast("Department updated!", "success");
        } else {
            window.db.departments.push({ name, desc });
            showToast("Department added!", "success");
        }
        saveToStorage();
        renderDepartments();
        toggleDeptForm();
    });
}

// --- Employee Form ---
const eForm = document.getElementById('employee-form');
if (eForm) {
    eForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('emp-email').value;
        if (!window.db.accounts.find(a => a.email === email)) return showToast("Error: Account email not found!", "danger"); 

        const empData = {
            id: document.getElementById('emp-id').value,
            email: email,
            position: document.getElementById('emp-position').value,
            dept: document.getElementById('emp-dept').value,
            hireDate: document.getElementById('emp-hire-date').value
        };

        const editId = e.target.dataset.editId;
        if (editId) {
            const idx = window.db.employees.findIndex(em => em.id === editId);
            window.db.employees[idx] = empData;
            showToast("Employee updated!", "success");
        } else {
            window.db.employees.push(empData);
            showToast("Employee created!", "success");
        }
        saveToStorage();
        renderEmployeesTable();
        toggleEmployeeForm();
    });
}

// --- Request Form ---
const rForm = document.getElementById('new-request-form');
if (rForm) {
    rForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const items = Array.from(document.querySelectorAll('.item-row')).map(row => ({
            name: row.querySelector('.item-name').value,
            qty: row.querySelector('.item-qty').value
        }));
        
        if (items.length === 0) return showToast("Add at least one item!", "danger"); 

        window.db.requests.push({
            id: Date.now(),
            date: new Date().toLocaleDateString(),
            type: document.getElementById('req-type').value,
            items: items,
            status: 'Pending',
            employeeEmail: currentUser.email
        });
        saveToStorage(); 
        bootstrap.Modal.getInstance(document.getElementById('requestModal')).hide();
        e.target.reset();
        renderRequests();
        showToast("Request submitted!", "success");
    });
}

// --- Dynamic Items (Add/Remove rows in Request Modal) ---
document.addEventListener('click', (e) => {
    const container = document.getElementById('dynamic-items-container');
    if (!container) return;
    if (e.target.classList.contains('add-item-btn')) { 
        e.preventDefault();
        const newRow = document.createElement('div');
        newRow.className = 'input-group mb-2 item-row';
        newRow.innerHTML = `<input type="text" class="form-control item-name" placeholder="Item name" required>
            <input type="number" class="form-control item-qty text-center" value="1" style="max-width: 60px;" required>
            <button type="button" class="btn btn-outline-danger remove-item-btn">×</button>`;
        container.appendChild(newRow);
    }
    if (e.target.classList.contains('remove-item-btn')) e.target.closest('.item-row').remove(); 
});


// ==========================================
// SECTION 8: App Initialization (Always Last)
// ==========================================

async function initApp() {
    loadFromStorage();

    const token = sessionStorage.getItem('authToken');
    
    if (token) {
        try {
            const response = await fetch('http://localhost:3000/api/profile', {
                method: 'GET',
                headers: getAuthHeader()
            });

            if (response.ok) {
                const data = await response.json(); 
                
                setAuthState(true, { 
                    firstName: data.user.firstName, 
                    lastName: data.user.lastName,
                    email: data.user.username,
                    role: data.user.role 
                });
            } else {
                sessionStorage.removeItem('authToken');
                setAuthState(false);
            }
        } catch (err) {
            console.error("Could not reach backend to verify session.");
        }
    }
    handleRouting();
}

window.addEventListener('hashchange', handleRouting); 
initApp();