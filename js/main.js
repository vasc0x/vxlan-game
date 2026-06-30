// Main UI wiring and initialization

// ─── Terminal ─────────────────────────────────────────────────────────────────

let cmdHistory = [];
let historyIdx  = -1;

function appendTerminalLine(text, cssClass) {
  const output = document.getElementById('term-output');
  const line   = document.createElement('div');
  line.className = 'term-line' + (cssClass ? ` ${cssClass}` : '');
  line.textContent = text;
  output.appendChild(line);
  output.scrollTop = output.scrollHeight;
}

function appendTerminalHtml(html) {
  const output = document.getElementById('term-output');
  const pre    = document.createElement('pre');
  pre.className = 'term-pre';
  pre.textContent = html;
  output.appendChild(pre);
  output.scrollTop = output.scrollHeight;
}

function setPrompt(promptStr) {
  document.getElementById('term-prompt').textContent = promptStr;
}

function submitCommand() {
  const input = document.getElementById('term-input');
  const raw   = input.value;
  input.value = '';

  // Record in history
  if (raw.trim()) {
    cmdHistory.unshift(raw);
    if (cmdHistory.length > 100) cmdHistory.pop();
  }
  historyIdx = -1;

  const prompt = document.getElementById('term-prompt').textContent;
  appendTerminalLine(prompt + raw, 'term-cmd');

  const result = execCommand(raw);

  if (result.output) {
    appendTerminalHtml(result.output);
  }
  setPrompt(result.prompt);
}

// ─── Device tabs ──────────────────────────────────────────────────────────────

function switchDevice(name) {
  STATE.activeDevice = name;
  document.querySelectorAll('.dev-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.dev === name);
  });
  setPrompt(buildPrompt());
  appendTerminalLine(`\n--- Switched to ${name} ---\n`, 'term-info');
  updateTopologySvg();
}

// ─── Objectives panel ─────────────────────────────────────────────────────────

function renderObjectives() {
  const container = document.getElementById('objectives-list');
  container.innerHTML = '';

  for (const obj of OBJECTIVES.list) {
    const done = OBJECTIVES.completedIds.has(obj.id);
    const prog = obj.progress();
    const pct  = Math.round((prog.done / prog.total) * 100);

    const el = document.createElement('div');
    el.className = 'obj-item' + (done ? ' complete' : '');
    el.dataset.id = obj.id;

    el.innerHTML = `
      <div class="obj-header" onclick="toggleObjective('${obj.id}')"
           style="background: linear-gradient(to right, rgba(63,185,80,0.22) ${pct}%, transparent ${pct}%)">
        <span class="obj-check">${done ? '✓' : '○'}</span>
        <span class="obj-title">${obj.title}</span>
        <span class="obj-pct">${pct}%</span>
      </div>
      <div class="obj-body" id="obj-body-${obj.id}" style="display:none">
        <p class="obj-desc">${obj.desc}</p>
        <div class="obj-progress"><div class="obj-bar" style="width:${pct}%"></div></div>
        <pre class="obj-hint">${obj.hint}</pre>
        <button class="btn-hint" onclick="showHint('${obj.id}')">Show in terminal</button>
      </div>
    `;
    container.appendChild(el);
  }
}

function toggleObjective(id) {
  const body = document.getElementById('obj-body-' + id);
  if (body) body.style.display = body.style.display === 'none' ? 'block' : 'none';
}

function showHint(id) {
  const obj = OBJECTIVES.list.find(o => o.id === id);
  if (!obj) return;
  appendTerminalLine('\n--- Hint ---', 'term-info');
  appendTerminalHtml(obj.hint);
}

// ─── Reference panel ──────────────────────────────────────────────────────────

function renderReference() {
  const el = document.getElementById('reference-panel');
  el.innerHTML = `
<div class="ref-section">
  <h4>Address Plan</h4>
  <table class="ref-table">
    <tr><th>Device</th><th>Lo0 (router-id)</th><th>Lo1 (VTEP)</th></tr>
    <tr><td>SPINE-1</td><td>10.0.0.1/32</td><td>10.1.0.1/32</td></tr>
    <tr><td>SPINE-2</td><td>10.0.0.2/32</td><td>10.1.0.2/32</td></tr>
    <tr><td>LEAF-1</td><td>10.0.0.3/32</td><td>10.1.0.3/32</td></tr>
    <tr><td>LEAF-2</td><td>10.0.0.4/32</td><td>10.1.0.4/32</td></tr>
  </table>
</div>
<div class="ref-section">
  <h4>P2P Links</h4>
  <table class="ref-table">
    <tr><th>Link</th><th>Spine IP</th><th>Leaf IP</th></tr>
    <tr><td>S1 E1/1 ↔ L1 E1/1</td><td>10.10.1.0/31</td><td>10.10.1.1/31</td></tr>
    <tr><td>S1 E1/2 ↔ L2 E1/1</td><td>10.10.1.2/31</td><td>10.10.1.3/31</td></tr>
    <tr><td>S2 E1/1 ↔ L1 E1/2</td><td>10.10.1.4/31</td><td>10.10.1.5/31</td></tr>
    <tr><td>S2 E1/2 ↔ L2 E1/2</td><td>10.10.1.6/31</td><td>10.10.1.7/31</td></tr>
  </table>
</div>
<div class="ref-section">
  <h4>VNI Mappings</h4>
  <table class="ref-table">
    <tr><th>VLAN</th><th>VNI</th><th>Multicast</th></tr>
    <tr><td>100 (TENANT_A)</td><td>10100</td><td>239.1.1.1</td></tr>
    <tr><td>200 (TENANT_B)</td><td>10200</td><td>239.1.1.2</td></tr>
    <tr><td>900 (L3VNI PROD)</td><td>50000</td><td>n/a (associate-vrf)</td></tr>
  </table>
</div>
<div class="ref-section">
  <h4>Global Settings</h4>
  <table class="ref-table">
    <tr><td>BGP ASN</td><td>65001 (iBGP)</td></tr>
    <tr><td>OSPF Process</td><td>UNDERLAY</td></tr>
    <tr><td>OSPF Area</td><td>0.0.0.0</td></tr>
    <tr><td>PIM RP</td><td>10.0.0.1 (SPINE-1 Lo0)</td></tr>
    <tr><td>Anycast GW MAC</td><td>0001.0001.0001</td></tr>
    <tr><td>VRF</td><td>PROD</td></tr>
  </table>
</div>
  `;
}

// ─── Topology SVG ─────────────────────────────────────────────────────────────

const TOPO_POS = {
  'SPINE-1': { x: 80,  y: 40 },
  'SPINE-2': { x: 200, y: 40 },
  'LEAF-1':  { x: 80,  y: 130 },
  'LEAF-2':  { x: 200, y: 130 },
};

const LINKS = [
  ['SPINE-1', 'LEAF-1'], ['SPINE-1', 'LEAF-2'],
  ['SPINE-2', 'LEAF-1'], ['SPINE-2', 'LEAF-2'],
];

function updateTopologySvg() {
  const svg = document.getElementById('topo-svg');
  svg.innerHTML = '';

  // Draw links
  for (const [a, b] of LINKS) {
    const pa = TOPO_POS[a], pb = TOPO_POS[b];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', pa.x + 20); line.setAttribute('y1', pa.y + 14);
    line.setAttribute('x2', pb.x + 20); line.setAttribute('y2', pb.y + 14);

    // Color by OSPF state
    const devA = STATE.devices[a], devB = STATE.devices[b];
    const fabA = FABRIC.devices[a];
    const linkA = fabA.links.find(l => l.peer === b);
    const intfA = linkA ? devA.interfaces[linkA.intf] : null;
    const fabB = FABRIC.devices[b];
    const linkB = fabB.links.find(l => l.peer === a);
    const intfB = linkB ? devB.interfaces[linkB.intf] : null;

    const ospfUp = intfA?.ospfProcess && !intfA.shutdown && intfB?.ospfProcess && !intfB.shutdown;
    line.setAttribute('stroke', ospfUp ? '#4ade80' : '#444');
    line.setAttribute('stroke-width', '2');
    svg.appendChild(line);
  }

  // Draw nodes
  for (const [name, pos] of Object.entries(TOPO_POS)) {
    const dev   = STATE.devices[name];
    const fab   = FABRIC.devices[name];
    const isActive = STATE.activeDevice === name;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('cursor', 'pointer');
    g.addEventListener('click', () => switchDevice(name));

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', pos.x); rect.setAttribute('y', pos.y);
    rect.setAttribute('width', 40); rect.setAttribute('height', 28);
    rect.setAttribute('rx', 4);

    // Color: active=blue, all features=green, partial=yellow, none=gray
    const featDone = FABRIC.requiredFeatures.every(f => dev.features.has(f));
    const bg = isActive ? '#2563eb' : (featDone ? '#16a34a' : (dev.features.size > 0 ? '#ca8a04' : '#374151'));
    rect.setAttribute('fill', bg);
    rect.setAttribute('stroke', isActive ? '#93c5fd' : '#6b7280');
    rect.setAttribute('stroke-width', isActive ? '2' : '1');
    g.appendChild(rect);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', pos.x + 20); text.setAttribute('y', pos.y + 12);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#fff');
    text.setAttribute('font-size', '7');
    text.setAttribute('font-family', 'monospace');
    text.textContent = name.replace('-', '‑'); // non-breaking hyphen
    g.appendChild(text);

    const sub = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    sub.setAttribute('x', pos.x + 20); sub.setAttribute('y', pos.y + 22);
    sub.setAttribute('text-anchor', 'middle');
    sub.setAttribute('fill', '#cbd5e1');
    sub.setAttribute('font-size', '6');
    sub.setAttribute('font-family', 'monospace');
    sub.textContent = fab.type === 'spine' ? 'spine' : 'leaf';
    g.appendChild(sub);

    svg.appendChild(g);
  }
}

// ─── Panel toggle ─────────────────────────────────────────────────────────────

function togglePanel(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = el.style.display === 'none' ? '' : 'none';
}

// ─── Keyboard handling ────────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  const input = document.getElementById('term-input');

  if (document.activeElement !== input) {
    if (e.key !== 'Tab') input.focus();
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    submitCommand();
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    historyIdx = Math.min(historyIdx + 1, cmdHistory.length - 1);
    if (cmdHistory[historyIdx] !== undefined) input.value = cmdHistory[historyIdx];
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    historyIdx = Math.max(historyIdx - 1, -1);
    input.value = historyIdx >= 0 ? cmdHistory[historyIdx] : '';
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    // Simple tab completion hints
    const v = input.value.toLowerCase().trim();
    const completions = getTabCompletions(v);
    if (completions.length === 1) {
      input.value = completions[0] + ' ';
    } else if (completions.length > 1) {
      appendTerminalLine('', '');
      appendTerminalLine(completions.join('  '), 'term-info');
    }
  }
});

function getTabCompletions(partial) {
  const mode = cliMode().mode;
  const allCmds = {
    exec:   ['configure terminal', 'show version', 'show running-config', 'show ip interface brief',
             'show ip ospf neighbors', 'show ip ospf interface', 'show bgp l2vpn evpn summary',
             'show nve peers', 'show nve vni', 'show vlan brief', 'show feature', 'end'],
    config: ['hostname ', 'feature ospf', 'feature bgp', 'feature pim', 'feature nv overlay',
             'feature vn-segment-vlan-based', 'feature interface-vlan',
             'no feature ', 'interface ', 'router ospf UNDERLAY', 'router bgp 65001',
             'vlan ', 'vrf context ', 'nv overlay evpn',
             'fabric forwarding anycast-gateway-mac ', 'ip pim rp-address ', 'end', 'exit'],
    intf:   ['ip address ', 'ip router ospf UNDERLAY area 0.0.0.0',
             'ip ospf network point-to-point', 'ip pim sparse-mode',
             'no switchport', 'no shutdown', 'shutdown', 'description ',
             'vrf member ', 'fabric forwarding mode anycast-gateway', 'exit', 'end'],
  };
  const cmds = allCmds[mode] || [];
  return cmds.filter(c => c.startsWith(partial));
}

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  renderObjectives();
  renderReference();
  updateTopologySvg();
  setPrompt(buildPrompt());

  appendTerminalLine('NX-OS VXLAN Fabric Builder — Build Mode', 'term-info');
  appendTerminalLine('Type commands below. Use ArrowUp for history, Tab for completion, ? for help.', 'term-info');
  appendTerminalLine('Click an objective to expand it and see hints.\n', 'term-info');

  document.getElementById('term-input').focus();

  // Refresh topology SVG periodically so link colors update
  setInterval(updateTopologySvg, 2000);
}

window.addEventListener('DOMContentLoaded', init);
