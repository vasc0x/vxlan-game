// Sandbox Mode - Free-form VXLAN Configuration

function initSandboxMode() {
    setupSandboxTopology();
    setupConfigEditor();
}

function setupSandboxTopology() {
    const svg = document.getElementById('topology-svg');
    svg.innerHTML = '';

    // Draw two VXLAN fabric sites
    drawSite(svg, 50, 50, 'Site A', 'blue');
    drawSite(svg, 450, 50, 'Site B', 'green');
    drawInterSiteLink(svg);
}

function drawSite(svg, x, y, siteLabel, color) {
    // Draw site boundary
    const rectBg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rectBg.setAttribute('x', x);
    rectBg.setAttribute('y', y);
    rectBg.setAttribute('width', 300);
    rectBg.setAttribute('height', 320);
    rectBg.setAttribute('fill', 'none');
    rectBg.setAttribute('stroke', color);
    rectBg.setAttribute('stroke-width', '2');
    rectBg.setAttribute('stroke-dasharray', '5,5');
    rectBg.setAttribute('rx', '5');
    svg.appendChild(rectBg);

    // Site label
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', x + 10);
    label.setAttribute('y', y + 20);
    label.setAttribute('fill', color);
    label.setAttribute('font-weight', 'bold');
    label.setAttribute('font-size', '14');
    label.textContent = siteLabel;
    svg.appendChild(label);

    // Spine switches
    drawDevice(svg, x + 50, y + 60, 'Spine1', color);
    drawDevice(svg, x + 180, y + 60, 'Spine2', color);

    // Leaf switches
    drawDevice(svg, x + 50, y + 150, 'Leaf1', color);
    drawDevice(svg, x + 180, y + 150, 'Leaf2', color);

    // Hosts
    drawDevice(svg, x + 50, y + 240, 'Host1', 'black');
    drawDevice(svg, x + 180, y + 240, 'Host2', 'black');

    // Connections
    connectDevices(svg, x + 75, y + 80, x + 75, y + 150, color);
    connectDevices(svg, x + 205, y + 80, x + 205, y + 150, color);
    connectDevices(svg, x + 75, y + 170, x + 75, y + 240, color);
    connectDevices(svg, x + 205, y + 170, x + 205, y + 240, color);
}

function drawDevice(svg, x, y, label, color) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x - 20);
    rect.setAttribute('y', y);
    rect.setAttribute('width', 40);
    rect.setAttribute('height', 30);
    rect.setAttribute('fill', color);
    rect.setAttribute('fill-opacity', '0.2');
    rect.setAttribute('stroke', color);
    rect.setAttribute('stroke-width', '1.5');
    rect.setAttribute('rx', '3');
    svg.appendChild(rect);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x);
    text.setAttribute('y', y + 20);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', '#000');
    text.textContent = label;
    svg.appendChild(text);
}

function connectDevices(svg, x1, y1, x2, y2, color) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', '1.5');
    svg.appendChild(line);
}

function drawInterSiteLink(svg) {
    // Draw DCI (Data Center Interconnect) link
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', 350);
    line.setAttribute('y1', 200);
    line.setAttribute('x2', 450);
    line.setAttribute('y2', 200);
    line.setAttribute('stroke', 'red');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-dasharray', '5,5');
    svg.appendChild(line);

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', 400);
    label.setAttribute('y', 190);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '12');
    label.setAttribute('fill', 'red');
    label.setAttribute('font-weight', 'bold');
    label.textContent = 'DCI Link';
    svg.appendChild(label);
}

function setupConfigEditor() {
    switchConfigTab('vlan');
}

function switchConfigTab(tab) {
    document.querySelectorAll('.config-tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');

    const content = document.getElementById('config-content');

    const configs = {
        vlan: `
# VLAN to VNI Mapping Configuration
# Configure on each Leaf switch

feature nv overlay

! VLAN Configuration
vlan 100
  name Production
  vn-segment 5100

vlan 101
  name Development
  vn-segment 5101

vlan 102
  name Management
  vn-segment 5102

! Interface VLAN assignment
interface Eth1/1
  switchport mode trunk
  switchport trunk allowed vlan 100,101,102
        `,
        vni: `
# VNI Pool Configuration
# Define VNI ranges for your fabric

! VNI Range: 5000-5999 for Legacy VLANs
! VNI Range: 6000-6999 for New Applications
! VNI Range: 7000-7999 for Management

! Define VNI globally
vlan 100
  vn-segment 5100
vlan 101
  vn-segment 5101
vlan 102
  vn-segment 5102

! Document your VNI allocation:
! VLAN 100 -> VNI 5100 (Production)
! VLAN 101 -> VNI 5101 (Development)
! VLAN 102 -> VNI 5102 (Management)
        `,
        bgp: `
# BGP EVPN Configuration for Multi-Site VXLAN

router bgp 65000
  router-id 192.168.1.1
  bestpath as-path multipath-relax
  
  ! iBGP neighbors (within site)
  neighbor 192.168.1.2 remote-as 65000
  neighbor 192.168.1.3 remote-as 65000
  neighbor 192.168.1.4 remote-as 65000
  
  ! eBGP neighbor (inter-site)
  neighbor 192.168.2.1 remote-as 65001
  
  address-family l2vpn evpn
    neighbor 192.168.1.2 activate
    neighbor 192.168.1.2 send-community extended
    neighbor 192.168.1.3 activate
    neighbor 192.168.1.3 send-community extended
    neighbor 192.168.1.4 activate
    neighbor 192.168.1.4 send-community extended
    neighbor 192.168.2.1 activate
    neighbor 192.168.2.1 send-community extended
  address-family-end
        `,
        commands: `
# Useful VXLAN Troubleshooting Commands

show nve interface nve 1
  -> Verify VTEP status

show interface nve 1
  -> Check NVE interface admin/operational status

show bgp l2vpn evpn summary
  -> Verify BGP EVPN neighbors and routes

show bgp l2vpn evpn neighbors 192.168.1.2
  -> Check specific BGP neighbor details

show mac address-table
  -> View locally learned MAC addresses

show l2route evpn mac esi
  -> Verify EVPN MAC routes

ping <IP> source <IP> evpn
  -> Test VXLAN connectivity

show vlan
  -> Verify VLAN to VNI mappings
        `
    };

    content.textContent = configs[tab] || '';
}

function validateSandboxConfig() {
    const content = document.getElementById('config-content');
    const configText = content.textContent;

    // Simple validation checks
    const checks = {
        hasNVE: configText.includes('nve'),
        hasVLAN: configText.includes('vlan'),
        hasVNI: configText.includes('vn-segment'),
        hasBGP: configText.includes('router bgp'),
        hasEVPN: configText.includes('l2vpn evpn')
    };

    const passedChecks = Object.values(checks).filter(v => v).length;
    const totalChecks = Object.keys(checks).length;

    let message = `Configuration Validation: ${passedChecks}/${totalChecks} checks passed\n\n`;

    if (!checks.hasNVE) message += '❌ Missing NVE interface configuration\n';
    if (!checks.hasVLAN) message += '❌ Missing VLAN configuration\n';
    if (!checks.hasVNI) message += '❌ Missing VNI mapping (vn-segment)\n';
    if (!checks.hasBGP) message += '❌ Missing BGP configuration\n';
    if (!checks.hasEVPN) message += '❌ Missing BGP EVPN address family\n';

    if (passedChecks === totalChecks) {
        showNotification('✓ Configuration looks complete! Good job!', 'success');
        message += '\n✓ All configuration sections present!';
    } else {
        showNotification('Configuration incomplete. Review the items above.', 'error');
    }

    alert(message);
}
