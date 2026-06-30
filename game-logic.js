// Main Game Logic

const GameState = {
    currentMode: 'menu',
    currentScenario: null,
    sandboxConfig: {
        vlanMapping: {},
        vniPool: [],
        bgpConfig: {},
        devices: []
    },
    quizProgress: {
        answered: 0,
        correct: 0
    },
    userStats: {
        scenariosCompleted: 0,
        correctAnswers: 0,
        totalQuestions: 0
    }
};

// Initialize game
function initGame() {
    console.log('VXLAN Game Initialized');
    loadScenarios();
    loadQuizzes();
    setupEventListeners();
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const mode = e.target.dataset.mode;
            switchMode(mode);
        });
    });
}

function switchMode(mode) {
    // Hide all sections
    document.querySelectorAll('.mode-section').forEach(section => {
        section.classList.remove('active');
    });

    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        }
    });

    // Show selected section
    const section = document.getElementById(mode);
    if (section) {
        section.classList.add('active');
        GameState.currentMode = mode;

        // Initialize mode-specific content
        if (mode === 'scenarios') {
            initScenariosMode();
        } else if (mode === 'sandbox') {
            initSandboxMode();
        } else if (mode === 'quiz') {
            initQuizMode();
        } else if (mode === 'learn') {
            initLearnMode();
        }
    }
}

function toggleExpand(element) {
    element.classList.toggle('expanded');
}

// Utility Functions
function showNotification(message, type = 'info') {
    // Create a simple notification system
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#48bb78' : type === 'error' ? '#f56565' : '#667eea'};
        color: white;
        padding: 1rem 2rem;
        border-radius: 4px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.3);
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function addStyleTag(css) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
}

addStyleTag(`
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`);

// Initialize on page load
document.addEventListener('DOMContentLoaded', initGame);
