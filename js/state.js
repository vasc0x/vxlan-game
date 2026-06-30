// Mutable per-device state — tracks everything the player has configured

function createDevice(name) {
  return {
    hostname: name,
    features: new Set(),
    interfaces: {},     // key: normalized intf name
    ospf: {},           // key: process name
    bgp: null,
    nvOverlayEvpn: false,
    anycastGwMac: null,
    pimRp: [],          // array of { address, prefixList? }
    pimSsmRange: null,
    vlans: {},          // key: vlan id (number)
    vrfs: {},           // key: vrf name
    nve: null,          // { sourceIntf, hostReachability, shutdown, members: {} }
  };
}

function createIntf(type = 'ethernet') {
  return {
    type,               // 'ethernet' | 'loopback' | 'svi' | 'nve'
    description: '',
    shutdown: type === 'ethernet',  // ethernets start admin-down in NX-OS
    ip: null,           // '1.2.3.4/24'
    noSwitchport: type === 'loopback',
    ospfProcess: null,
    ospfArea: null,
    ospfNetwork: null,  // 'point-to-point' etc
    ospfPassive: false,
    pim: false,
    vrfMember: null,
    anycastGw: false,
  };
}

const STATE = {
  activeDevice: 'SPINE-1',
  devices: Object.fromEntries(
    Object.keys(FABRIC.devices).map(n => [n, createDevice(n)])
  ),
};

// Mode state is per-device so switching tabs restores context
const CLI_MODE = Object.fromEntries(
  Object.keys(FABRIC.devices).map(n => [n, {
    mode: 'exec',
    context: {},  // { intf, ospfProc, bgpAsn, bgpNeighbor, vlanId, vrfName, nveVni }
    modeStack: [], // for exit navigation
  }])
);

function devState() { return STATE.devices[STATE.activeDevice]; }
function cliMode()  { return CLI_MODE[STATE.activeDevice]; }

function normalizeIntf(raw) {
  // 'lo0' → 'loopback0', 'e1/1' → 'Ethernet1/1', 'Eth1/1' → 'Ethernet1/1'
  const s = raw.toLowerCase().trim();
  if (/^lo(opback)?\s*(\d+)$/.test(s)) {
    return 'loopback' + s.replace(/^lo(opback)?\s*/, '');
  }
  if (/^(eth(ernet)?|e)\s*(\d+\/\d+)$/.test(s)) {
    const num = s.match(/(\d+\/\d+)$/)[1];
    return 'Ethernet' + num;
  }
  if (/^vlan\s*(\d+)$/i.test(s)) {
    return 'Vlan' + s.replace(/^vlan\s*/i, '');
  }
  if (/^nve\s*(\d+)$/.test(s)) {
    return 'nve' + s.replace(/^nve\s*/, '');
  }
  return raw;
}

function getOrCreateIntf(dev, rawName) {
  const name = normalizeIntf(rawName);
  if (!dev.interfaces[name]) {
    let type = 'ethernet';
    if (name.startsWith('loopback')) type = 'loopback';
    else if (name.startsWith('Vlan'))   type = 'svi';
    else if (name.startsWith('nve'))    type = 'nve';
    dev.interfaces[name] = createIntf(type);
  }
  return dev.interfaces[name];
}
