async function fetchTeam() {
    const res = await fetch('/api/team/users', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    });
    const users = await res.json();
    renderTeamTable(users);
}

function renderTeamTable(users) {
    const container = document.getElementById('teamContainer');
    if (!container) return;

    container.innerHTML = users.map(user => `
        <div class="team-card">
            <img src="${user.avatar}" alt="${user.name}" class="team-avatar">
            <div class="team-info">
                <h4>${user.name}</h4>
                <p>${user.email}</p>
                <span class="role-badge ${user.role.toLowerCase()}">${user.role}</span>
                <span class="status-dot ${user.status}"></span>
            </div>
            <div class="team-actions">
                <button onclick="editUser('${user._id}')">Edit</button>
            </div>
        </div>
    `).join('');
}

async function inviteMember() {
    // Logic to invite member via email
    const email = prompt("Enter email to invite:");
    if (email) {
        alert("Invite sent to " + email);
    }
}
