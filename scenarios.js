// Scenarios Game Mode

const SCENARIOS = [
    {
        id: 1,
        title: "VLAN to VNI Mismatch",
        difficulty: "easy",
        description: "Two sites report loss of connectivity. VLAN 100 on Site A should map to VNI 5100, but it's configured as VNI 5000.",
        scenario: `
Site A - Leaf 1 (BROKEN):
interface Ethernet1/1
  switchport mode trunk
vlan 100
  name Production

vlan 100
  vn-segment 5000

Site B - Leaf 1 (CORRECT):
interface Ethernet1/1
  switchport mode trunk
vlan 100
  name Production

vlan 100
  vn-segment 5100
        `,
        issue: "VNI mismatch between sites: Site A uses VNI 5000, Site B uses VNI 5100",
        solution: "Change Site A VLAN 100 to use VNI 5100",
        correctConfig: `
vlan 100
  vn-segment 5100
        `,
        hints: [
            "Check VNI consistency across all sites",
            "Same VLAN on different sites must have the same VNI",
            "VNI mismatch prevents traffic from being recognized"
        ],
        questions: [
            "Why is VNI consistency important across sites?",
            "What happens when the same VLAN has different VNIs on different sites?"
        ]
    },
    {
        id: 2,
        title: "Missing VXLAN Tunnel Endpoint",
        difficulty: "medium",
        description: "Site A and Site B cannot establish inter-site VXLAN connectivity. The VTEP (tunnel endpoint) is missing configuration on one site.",
        scenario: `
Site A - Leaf 1 (BROKEN):
feature nv overlay
feature vxlan

interface nve1

Site B - Leaf 1 (CORRECT):
feature nv overlay
feature vxlan

interface nve1
  no shutdown
  source-interface loopback 1
  member vni 5100 associate-vrf
  member vni 5101 associate-vrf
        `,
        issue: "VTEP on Site A is not configured. NVE interface exists but is not active.",
        solution: "Activate VTEP with proper source interface and VNI membership",
        correctConfig: `
interface nve1
  no shutdown
  source-interface loopback 1
  member vni 5100 associate-vrf
  member vni 5101 associate-vrf
        `,
        hints: [
            "VXLAN requires NVE (Network Virtualization Endpoint) interface",
            "NVE must have a source interface (usually loopback)",
            "All VNIs must be registered with the VTEP",
            "Check if the VTEP is administratively down"
        ],
        questions: [
            "What is the purpose of the NVE interface?",
            "Why do we use a loopback interface as the VTEP source?"
        ]
    },
    {
        id: 3,
        title: "BGP EVPN Route Exchange Failure",
        difficulty: "hard",
        description: "Both sites are configured with VXLAN but MAC addresses are not being learned across sites. BGP EVPN route exchange has failed.",
        scenario: `
Site A - Spine (BROKEN):
router bgp 65000
  router-id 192.168.1.1
  bestpath as-path multipath-relax
  neighbor 192.168.1.2 remote-as 65000
  address-family l2vpn evpn
    neighbor 192.168.1.2 send-community extended
    ! Missing: activate command

Site B - Spine (CORRECT):
router bgp 65001
  router-id 192.168.2.1
  bestpath as-path multipath-relax
  neighbor 192.168.2.2 remote-as 65001
  neighbor 192.168.1.1 remote-as 65000
  address-family l2vpn evpn
    neighbor 192.168.2.2 activate
    neighbor 192.168.2.2 send-community extended
    neighbor 192.168.1.1 activate
    neighbor 192.168.1.1 send-community extended
        `,
        issue: "BGP EVPN neighbor not activated in address-family. Routes won't be exchanged.",
        solution: "Activate the BGP neighbor in the EVPN address family",
        correctConfig: `
router bgp 65000
  address-family l2vpn evpn
    neighbor 192.168.1.2 activate
    neighbor 192.168.1.2 send-community extended
        `,
        hints: [
            "BGP neighbors must be explicitly activated in each address family",
            "Missing 'activate' command means routes won't be advertised",
            "Check 'show bgp l2vpn evpn neighbors' for neighbor status",
            "BGP EVPN is required for inter-site MAC learning"
        ],
        questions: [
            "What does BGP EVPN do in a multi-site fabric?",
            "Why is the 'activate' command necessary in the address-family?"
        ]
    },
    {
        id: 4,
        title: "Multicast Configuration Missing",
        difficulty: "medium",
        description: "BUM (Broadcast, Unknown unicast, Multicast) traffic is not working between sites. Multicast not configured for VXLAN replication.",
        scenario: `
Site A - Leaf (BROKEN):
feature nv overlay

vlan 100
  vn-segment 5100

interface nve1
  source-interface loopback 1
  ! Missing multicast configuration

Site B - Leaf (CORRECT):
feature nv overlay
ip multicast-routing

vlan 100
  vn-segment 5100

interface nve1
  source-interface loopback 1
  member vni 5100 mcast-group 239.1.1.1
        `,
        issue: "Multicast not configured for VNI replication. BUM traffic will be dropped.",
        solution: "Enable multicast routing and assign multicast group to VNI",
        correctConfig: `
ip multicast-routing
interface nve1
  member vni 5100 mcast-group 239.1.1.1
        `,
        hints: [
            "VXLAN uses multicast for BUM (broadcast) traffic by default",
            "Each VNI needs a dedicated multicast group",
            "Multicast routing must be enabled on the device",
            "Multicast group range: 224.0.0.0 to 239.255.255.255"
        ],
        questions: [
            "What is BUM traffic and why is it important?",
            "What's the alternative to multicast for VXLAN replication?"
        ]
    }
];

function loadScenarios() {
    console.log(`Loaded ${SCENARIOS.length} scenarios`);
}

function initScenariosMode() {
    const container = document.getElementById('scenarios-container');
    container.innerHTML = '';

    SCENARIOS.forEach(scenario => {
        const card = document.createElement('div');
        card.className = 'scenario-card';
        card.innerHTML = `
            <h3>${scenario.title}</h3>
            <span class="scenario-difficulty ${scenario.difficulty.toLowerCase()}">${scenario.difficulty.toUpperCase()}</span>
            <p>${scenario.description}</p>
            <button onclick="startScenario(${scenario.id})">Start Scenario</button>
        `;
        container.appendChild(card);
    });
}

function startScenario(scenarioId) {
    const scenario = SCENARIOS.find(s => s.id === scenarioId);
    if (!scenario) return;

    GameState.currentScenario = scenario;

    // Show modal or new view with scenario details
    showScenarioDetail(scenario);
}

function showScenarioDetail(scenario) {
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2000;
        padding: 1rem;
    `;

    const content = document.createElement('div');
    content.style.cssText = `
        background: white;
        border-radius: 8px;
        max-width: 900px;
        width: 100%;
        max-height: 90vh;
        overflow-y: auto;
        padding: 2rem;
    `;

    content.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
            <h2 style="color: #667eea; margin: 0;">${scenario.title}</h2>
            <button onclick="this.closest('div[style*=fixed]').remove()" style="background: #f56565; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer;">✕ Close</button>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 style="color: #666; margin-bottom: 0.5rem;">Problem Description</h3>
            <p style="color: #666; line-height: 1.6;">${scenario.description}</p>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 style="color: #666; margin-bottom: 0.5rem;">Current Configuration (BROKEN)</h3>
            <pre style="background: #f8f9fa; border: 1px solid #ddd; border-radius: 4px; padding: 1rem; overflow-x: auto; font-size: 0.85rem; color: #000;">${scenario.scenario}</pre>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 style="color: #667eea; margin-bottom: 0.5rem;">The Issue</h3>
            <p style="color: #f56565; font-weight: 600; background: #fdf2f2; padding: 1rem; border-radius: 4px; border-left: 4px solid #f56565;">${scenario.issue}</p>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 style="color: #666; margin-bottom: 0.5rem;">Hints</h3>
            <ul style="color: #666; line-height: 1.8;">
                ${scenario.hints.map(h => `<li>💡 ${h}</li>`).join('')}
            </ul>
        </div>

        <div style="margin-bottom: 1.5rem;">
            <h3 style="color: #666; margin-bottom: 0.75rem;">Your Fix</h3>
            <textarea id="scenario-answer" style="width: 100%; min-height: 200px; padding: 1rem; border: 1px solid #ddd; border-radius: 4px; font-family: 'Courier New', monospace; font-size: 0.9rem;" placeholder="Enter the corrected configuration here..."></textarea>
        </div>

        <div style="display: flex; gap: 1rem;">
            <button onclick="submitScenarioAnswer(${scenario.id})" style="background: #48bb78; color: white; border: none; padding: 0.75rem 2rem; border-radius: 4px; cursor: pointer; font-weight: 600; flex: 1;">Submit Answer</button>
            <button onclick="showScenarioSolution(${scenario.id})" style="background: #667eea; color: white; border: none; padding: 0.75rem 2rem; border-radius: 4px; cursor: pointer; font-weight: 600; flex: 1;">Show Solution</button>
        </div>
    `;

    modal.appendChild(content);
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

function submitScenarioAnswer(scenarioId) {
    const textArea = document.getElementById('scenario-answer');
    const answer = textArea.value.toLowerCase().trim();
    const scenario = SCENARIOS.find(s => s.id === scenarioId);

    if (!answer) {
        showNotification('Please enter your answer', 'error');
        return;
    }

    // Simple validation - check if key parts of solution are present
    const solutionKeywords = scenario.solution.toLowerCase().split(' ').filter(w => w.length > 3);
    const matchedKeywords = solutionKeywords.filter(kw => answer.includes(kw));

    if (matchedKeywords.length >= Math.ceil(solutionKeywords.length / 2)) {
        showNotification('Correct! You identified the issue! 🎉', 'success');
        GameState.userStats.scenariosCompleted++;
        setTimeout(() => {
            document.querySelector('div[style*=fixed]')?.remove();
        }, 1500);
    } else {
        showNotification('Not quite right. Review the hints and try again.', 'error');
    }
}

function showScenarioSolution(scenarioId) {
    const scenario = SCENARIOS.find(s => s.id === scenarioId);
    const textArea = document.getElementById('scenario-answer');

    const solutionText = `
${scenario.solution}

Corrected configuration:
${scenario.correctConfig}
    `;

    textArea.value = solutionText;
    showNotification('Solution shown. Study it and try another scenario!', 'info');
}
