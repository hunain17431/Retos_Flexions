// App state variables
const STORAGE_KEY = 'pushup_challenge_data_v1';
let appData = {
    history: [], // Array of { date: 'YYYY-MM-DD', target: number, done: number, completed: boolean }
    nextTarget: 10 // Default start updated to 10
};

// DOM Elements
const currentDateEl = document.getElementById('current-date');
const targetNumberEl = document.getElementById('target-number');
const pushupsInput = document.getElementById('pushups-input');
const saveBtn = document.getElementById('save-btn');
const motivationMsg = document.getElementById('motivation-message');
const historyList = document.getElementById('history-list');

// Initialize App
function init() {
    loadData();
    processMissedDays(); // Check and fill missed days
    displayDate();
    setupToday();
    renderHistory();
    attachEventListeners();
}

// Format Date: "Lunes, 20 de Enero"
function displayDate() {
    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    const today = new Date();
    // Capitalize first letter
    const dateString = today.toLocaleDateString('es-ES', options);
    currentDateEl.textContent = dateString.charAt(0).toUpperCase() + dateString.slice(1);
}

// Load data from LocalStorage
function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        appData = JSON.parse(stored);
    }
}

// Save data to LocalStorage
function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

// Helper: Get 'YYYY-MM-DD' for local timezone
function getTodayDateString() {
    // We strive to match the user's local day concept
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Logic to fill in missed days
function processMissedDays() {
    if (appData.history.length === 0) return;

    // Get the most recent entry
    // History is usually sorted or unshifted, but let's be safe and sort copy
    const sortedHistory = [...appData.history].sort((a, b) => new Date(b.date) - new Date(a.date));
    const lastEntry = sortedHistory[0];
    const lastDate = new Date(lastEntry.date);

    // Normalise today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    lastDate.setHours(0, 0, 0, 0);

    // Calculate difference in days
    const diffTime = today - lastDate;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // If difference > 1, means we have gaps between last entry and today
    // Example: Last entry 20th. Today 22nd. Diff days = 2.
    // We need to fill 21st.

    if (diffDays > 1) {
        let currentTargetForMiss = lastEntry.completed
            ? lastEntry.target + 1
            : lastEntry.target + 1; // Logic: Always +1 as per planned schedule
        // Wait, if I simply take appData.nextTarget it might be easier
        let nextTargetTracker = appData.nextTarget;

        for (let i = 1; i < diffDays; i++) {
            const missedDate = new Date(lastDate);
            missedDate.setDate(lastDate.getDate() + i);

            const y = missedDate.getFullYear();
            const m = String(missedDate.getMonth() + 1).padStart(2, '0');
            const d = String(missedDate.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${d}`;

            // Add missed entry
            appData.history.unshift({
                date: dateStr,
                target: nextTargetTracker,
                done: 0,
                completed: false
            });

            // Increment target for next day as plan continues
            nextTargetTracker++;
        }

        // Update global nextTarget for Today
        appData.nextTarget = nextTargetTracker;
        saveData();
    }
}

// Setup logic for the current day
function setupToday() {
    const todayStr = getTodayDateString();

    // Check if we already have an entry for today
    const todayEntry = appData.history.find(h => h.date === todayStr);

    let target = appData.nextTarget;

    // If today exists, we might want to show what was already done or calculated
    if (todayEntry) {
        target = todayEntry.target;
        // If completed, maybe fill the input or disable? 
        // Requirement says: "Allow user to enter", so we let them update it.
        if (todayEntry.done > 0) {
            pushupsInput.value = todayEntry.done;
            checkCompletion(todayEntry.done, target);
        }
    }

    targetNumberEl.textContent = target;
}

// Event Listeners
function attachEventListeners() {
    saveBtn.addEventListener('click', handleSave);

    // Allow saving on Enter key in input
    pushupsInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSave();
    });
}

function handleSave() {
    const count = parseInt(pushupsInput.value);

    if (isNaN(count) || count < 0) {
        alert('Por favor, ingresa un número válido.');
        return;
    }

    const todayStr = getTodayDateString();
    const currentTarget = parseInt(targetNumberEl.textContent);

    // Determine status
    const isCompleted = count >= currentTarget;

    // Check if updating existing entry or new one
    const existingIndex = appData.history.findIndex(h => h.date === todayStr);

    if (existingIndex >= 0) {
        // Update existing
        appData.history[existingIndex].done = count;
        appData.history[existingIndex].completed = isCompleted;
    } else {
        // New entry
        appData.history.unshift({ // Add to beginning of array for display
            date: todayStr,
            target: currentTarget,
            done: count,
            completed: isCompleted
        });

        // Only increment next target if it's a new day completion
        // or a logic where nextTarget is always Today + 1 (regardless of completion?)
        // Requirement 5: "1 more than the previous day completed OR PLANNED"
        // So we define next day's target based on today's target + 1.
        appData.nextTarget = currentTarget + 1;
    }

    // Save and UI updates
    saveData();
    renderHistory();
    checkCompletion(count, currentTarget);

    // Animation feedback on button
    const originalText = saveBtn.textContent;
    saveBtn.textContent = '¡Guardado!';
    saveBtn.style.backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--success-color').trim();
    setTimeout(() => {
        saveBtn.textContent = originalText;
        saveBtn.style.backgroundColor = ''; // Revert to CSS default (or variable)
    }, 2000);
}

function checkCompletion(done, target) {
    if (done >= target) {
        motivationMsg.classList.remove('hidden');
    } else {
        motivationMsg.classList.add('hidden');
    }
}

// Render the history list
function renderHistory() {
    historyList.innerHTML = '';

    if (appData.history.length === 0) {
        historyList.innerHTML = '<li style="text-align:center; color:#999; padding:20px;">Aún no hay historial. ¡Empieza hoy!</li>';
        return;
    }

    // Sort by date descending (just in case, though unshift handles it)
    const sortedHistory = [...appData.history].sort((a, b) => new Date(b.date) - new Date(a.date));

    sortedHistory.forEach((item, index) => {
        const li = document.createElement('li');
        li.className = `history-item ${item.completed ? 'completed' : 'missed'}`;
        li.style.animationDelay = `${index * 0.1}s`; // Stagger animation

        // Format nice date for history, e.g., "27 Oct"
        // Parsing "YYYY-MM-DD" carefully to avoid timezone shifts
        const [y, m, d] = item.date.split('-');
        const dateObj = new Date(y, m - 1, d);
        const niceDate = dateObj.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

        const statusIcon = item.completed ? '✅' : '❌'; // Changed hourglass to X for missed/0

        li.innerHTML = `
            <span class="date">${niceDate}</span>
            <span class="target">Meta: ${item.target}</span>
            <span class="done">${item.done}</span>
            <span class="status">${statusIcon}</span>
        `;
        historyList.appendChild(li);
    });
}

// Run
init();
