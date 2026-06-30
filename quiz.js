// Quiz Mode - Knowledge Checks

const QUIZ_QUESTIONS = [
    {
        id: 1,
        question: "What does VXLAN stand for?",
        options: [
            "Virtual Extended Area Network",
            "Virtual Extensible LAN",
            "Virtual Expanded Local Area Network",
            "Virtual Extra Network Layer"
        ],
        correct: 1,
        explanation: "VXLAN is Virtual Extensible LAN, a network virtualization technology that enables Layer 2 extensibility over Layer 3 networks."
    },
    {
        id: 2,
        question: "What is the size of a VNI (VXLAN Network Identifier)?",
        options: [
            "16-bit (0-65535)",
            "20-bit (0-1048575)",
            "24-bit (0-16777215)",
            "32-bit (0-4294967295)"
        ],
        correct: 2,
        explanation: "A VNI is a 24-bit identifier, allowing for up to 16,777,215 unique VXLAN segments."
    },
    {
        id: 3,
        question: "Which UDP port is used by VXLAN encapsulation?",
        options: [
            "Port 179 (BGP)",
            "Port 4789 (VXLAN)",
            "Port 443 (HTTPS)",
            "Port 123 (NTP)"
        ],
        correct: 1,
        explanation: "VXLAN uses UDP port 4789 for encapsulation and transport of virtualized Layer 2 traffic."
    },
    {
        id: 4,
        question: "What does VTEP stand for?",
        options: [
            "Virtual Tunnel Endpoint",
            "VXLAN Tunnel Endpoint",
            "Virtual Transfer Endpoint",
            "VXLAN Transport Endpoint"
        ],
        correct: 1,
        explanation: "VTEP (VXLAN Tunnel Endpoint) is the network device that performs VXLAN encapsulation and decapsulation."
    },
    {
        id: 5,
        question: "In a Cisco Nexus VXLAN fabric, what is the NVE interface?",
        options: [
            "Network Virtualization Environment interface",
            "Network Virtual Edge interface",
            "Network Virtualization Endpoint interface",
            "Network Virtual Extension interface"
        ],
        correct: 2,
        explanation: "NVE (Network Virtualization Endpoint) is the logical interface where Cisco Nexus switches perform VXLAN encapsulation/decapsulation."
    },
    {
        id: 6,
        question: "What protocol is used for control plane in modern VXLAN fabrics?",
        options: [
            "OSPF",
            "IS-IS",
            "BGP EVPN",
            "IGRP"
        ],
        correct: 2,
        explanation: "BGP EVPN (Ethernet VPN) is the modern control plane for VXLAN, enabling automatic MAC learning and SVI reachability across the fabric."
    },
    {
        id: 7,
        question: "What is BUM traffic in the context of VXLAN?",
        options: [
            "Backup, Upgrade, Maintenance traffic",
            "Broadcast, Unknown, Multicast traffic",
            "Bulk, Unmanaged, Multi-tenant traffic",
            "Border, Unware, Multisegment traffic"
        ],
        correct: 1,
        explanation: "BUM (Broadcast, Unknown unicast, Multicast) traffic requires special handling in VXLAN, typically using multicast or head-end replication."
    },
    {
        id: 8,
        question: "Which switching technology is most commonly deployed in modern VXLAN fabrics?",
        options: [
            "Tree topology",
            "Ring topology",
            "Spine-leaf architecture",
            "Star topology"
        ],
        correct: 2,
        explanation: "Spine-leaf architecture is the standard for VXLAN fabrics, providing scalability, low latency, and equal-cost multipath routing."
    },
    {
        id: 9,
        question: "What is EVPN Route Type 3?",
        options: [
            "MAC/IP Advertisement Route",
            "Inclusive Multicast Route",
            "Ethernet Auto-Discovery Route",
            "IP Prefix Route"
        ],
        correct: 1,
        explanation: "EVPN Route Type 3 is an Inclusive Multicast Route used for BUM traffic distribution in VXLAN fabrics."
    },
    {
        id: 10,
        question: "In multi-site VXLAN, what must be consistent across all sites for the same VLAN?",
        options: [
            "Only the VLAN ID",
            "Only the VNI",
            "Both VLAN ID and VNI",
            "Neither needs to match"
        ],
        correct: 2,
        explanation: "The VNI must be consistent across all sites for the same VLAN to enable proper inter-site connectivity and traffic forwarding."
    }
];

function loadQuizzes() {
    console.log(`Loaded ${QUIZ_QUESTIONS.length} quiz questions`);
}

function initQuizMode() {
    const container = document.getElementById('quiz-container');
    container.innerHTML = '';

    GameState.quizProgress = { answered: 0, correct: 0 };

    // Add progress bar
    const progressDiv = document.createElement('div');
    progressDiv.style.cssText = 'margin-bottom: 2rem;';
    progressDiv.innerHTML = `
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="font-weight: 600; color: #667eea;">Progress</span>
            <span id="quiz-progress-text" style="color: #666;">0 / ${QUIZ_QUESTIONS.length}</span>
        </div>
        <div style="background: #ddd; border-radius: 4px; height: 8px; overflow: hidden;">
            <div id="quiz-progress-bar" style="background: #667eea; height: 100%; width: 0%; transition: width 0.3s ease; border-radius: 4px;"></div>
        </div>
    `;
    container.appendChild(progressDiv);

    // Add questions
    const questionsDiv = document.createElement('div');
    questionsDiv.id = 'quiz-questions';
    container.appendChild(questionsDiv);

    // Display first question
    displayQuizQuestion(0);

    // Add navigation buttons
    const navDiv = document.createElement('div');
    navDiv.style.cssText = 'display: flex; gap: 1rem; margin-top: 2rem; justify-content: center;';
    navDiv.innerHTML = `
        <button id="quiz-prev-btn" onclick="previousQuizQuestion()" style="background: #667eea; color: white; border: none; padding: 0.75rem 2rem; border-radius: 4px; cursor: pointer; font-weight: 600;">← Previous</button>
        <button id="quiz-next-btn" onclick="nextQuizQuestion()" style="background: #667eea; color: white; border: none; padding: 0.75rem 2rem; border-radius: 4px; cursor: pointer; font-weight: 600;">Next →</button>
        <button onclick="finishQuiz()" style="background: #48bb78; color: white; border: none; padding: 0.75rem 2rem; border-radius: 4px; cursor: pointer; font-weight: 600;">Finish Quiz</button>
    `;
    container.appendChild(navDiv);

    // Add keyboard navigation
    document.addEventListener('keydown', quizKeyboardHandler);
}

let currentQuizIndex = 0;

function displayQuizQuestion(index) {
    if (index < 0 || index >= QUIZ_QUESTIONS.length) return;

    currentQuizIndex = index;
    const question = QUIZ_QUESTIONS[index];
    const container = document.getElementById('quiz-questions');
    container.innerHTML = '';

    const questionDiv = document.createElement('div');
    questionDiv.className = 'quiz-question';
    questionDiv.innerHTML = `
        <h3>Question ${index + 1} of ${QUIZ_QUESTIONS.length}</h3>
        <p style="font-size: 1.1rem; margin-bottom: 1.5rem; color: #333;">${question.question}</p>
        <div class="quiz-options">
            ${question.options.map((option, i) => `
                <label class="quiz-option" onclick="selectQuizOption(${i}, ${question.correct})">
                    <input type="radio" name="quiz-option" value="${i}" style="cursor: pointer;">
                    <span>${option}</span>
                </label>
            `).join('')}
        </div>
        <div id="quiz-explanation" style="display: none; margin-top: 1.5rem; padding: 1rem; background: #f0f4ff; border-left: 4px solid #667eea; border-radius: 4px;">
            <strong style="color: #667eea;">Explanation:</strong>
            <p style="margin-top: 0.5rem; color: #666;">${question.explanation}</p>
        </div>
    `;
    container.appendChild(questionDiv);

    // Update progress
    updateQuizProgress();

    // Check if this question was already answered
    const radio = document.querySelector(`input[value="${GameState.quizAnswers?.[index]}"]`);
    if (radio) {
        radio.checked = true;
    }

    // Update button states
    document.getElementById('quiz-prev-btn').disabled = index === 0;
    document.getElementById('quiz-next-btn').disabled = index === QUIZ_QUESTIONS.length - 1;
}

function selectQuizOption(selectedIndex, correctIndex) {
    const options = document.querySelectorAll('.quiz-option');
    options.forEach(opt => {
        opt.classList.remove('correct', 'incorrect');
    });

    const selected = options[selectedIndex];
    
    if (!GameState.quizAnswers) {
        GameState.quizAnswers = {};
    }

    GameState.quizAnswers[currentQuizIndex] = selectedIndex;

    if (selectedIndex === correctIndex) {
        selected.classList.add('correct');
        if (!GameState.quizProgress.answeredCorrectly) {
            GameState.quizProgress.answeredCorrectly = {};
        }
        GameState.quizProgress.answeredCorrectly[currentQuizIndex] = true;
    } else {
        selected.classList.add('incorrect');
        options[correctIndex].classList.add('correct');
    }

    // Show explanation
    document.getElementById('quiz-explanation').style.display = 'block';

    updateQuizProgress();
}

function updateQuizProgress() {
    const answered = Object.keys(GameState.quizAnswers || {}).length;
    document.getElementById('quiz-progress-text').textContent = `${answered} / ${QUIZ_QUESTIONS.length}`;
    document.getElementById('quiz-progress-bar').style.width = `${(answered / QUIZ_QUESTIONS.length) * 100}%`;
}

function nextQuizQuestion() {
    if (currentQuizIndex < QUIZ_QUESTIONS.length - 1) {
        displayQuizQuestion(currentQuizIndex + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function previousQuizQuestion() {
    if (currentQuizIndex > 0) {
        displayQuizQuestion(currentQuizIndex - 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function quizKeyboardHandler(e) {
    if (GameState.currentMode !== 'quiz') return;
    
    if (e.key === 'ArrowRight') nextQuizQuestion();
    if (e.key === 'ArrowLeft') previousQuizQuestion();
}

function finishQuiz() {
    if (!GameState.quizAnswers || Object.keys(GameState.quizAnswers).length === 0) {
        showNotification('Please answer at least one question first', 'error');
        return;
    }

    let correctCount = 0;
    Object.keys(GameState.quizAnswers).forEach(index => {
        if (GameState.quizAnswers[index] === QUIZ_QUESTIONS[index].correct) {
            correctCount++;
        }
    });

    const percentage = Math.round((correctCount / QUIZ_QUESTIONS.length) * 100);
    const totalAnswered = Object.keys(GameState.quizAnswers).length;

    let message = `Quiz Results\n\n`;
    message += `Correct: ${correctCount} / ${totalAnswered}\n`;
    message += `Percentage: ${percentage}%\n\n`;

    if (percentage >= 80) {
        message += '🎉 Excellent! You have a strong understanding of VXLAN!';
    } else if (percentage >= 60) {
        message += '👍 Good job! Review the topics you missed.';
    } else {
        message += '📚 Keep studying! Review the learning resources.';
    }

    alert(message);
    GameState.userStats.correctAnswers += correctCount;
    GameState.userStats.totalQuestions += totalAnswered;
}

function initLearnMode() {
    // Learning mode is already configured in HTML
    console.log('Learning mode initialized');
}
