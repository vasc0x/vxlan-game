// NX-OS CLI engine — parse commands, mutate state, return output strings

// ─── helpers ──────────────────────────────────────────────────────────────────

function ipWithPrefix(addr, mask) {
  // Convert dotted-decimal mask to /prefix or keep if already /n
  if (mask === undefined) return addr; // already has /n
  const octets = mask.split('.').map(Number);
  let bits = 0;
  for (const o of octets) bits += o.toString(2).split('').filter(b => b === '1').length;
  return `${addr}/${bits}`;
}

function prefixToMask(prefix) {
  const n = parseInt(prefix);
  const mask = (0xFFFFFFFF << (32 - n)) >>> 0;
  return [(mask >>> 24) & 255, (mask >>> 16) & 255, (mask >>> 8) & 255, mask & 255].join('.');
}

function err(msg)  { return `\n% ${msg}\n`; }
function info(msg) { return msg; }

// ─── prompt builder ───────────────────────────────────────────────────────────

function buildPrompt() {
  const h = devState().hostname;
  const m = cliMode();
  switch (m.mode) {
    case 'exec':              return `${h}# `;
    case 'config':            return `${h}(config)# `;
    case 'intf':              return `${h}(config-if)# `;
    case 'ospf':              return `${h}(config-router)# `;
    case 'bgp':               return `${h}(config-router)# `;
    case 'bgp-af':            return `${h}(config-router-af)# `;
    case 'bgp-neighbor':      return `${h}(config-router-neighbor)# `;
    case 'bgp-neighbor-af':   return `${h}(config-router-neighbor-af)# `;
    case 'vlan':              return `${h}(config-vlan)# `;
    case 'vrf':               return `${h}(config-vrf)# `;
    case 'vrf-af':            return `${h}(config-vrf-af-ipv4)# `;
    case 'nve':               return `${h}(config-if-nve)# `;
    case 'nve-vni': {
      const vni = m.context.nveVni || '';
      return `${h}(config-if-nve-vni-${vni})# `;
    }
    default:                  return `${h}# `;
  }
}

// ─── main entry point ─────────────────────────────────────────────────────────

function execCommand(rawInput) {
  const raw = rawInput.trim();
  if (!raw) return { output: '', prompt: buildPrompt() };

  const lo   = raw.toLowerCase();
  const toks = lo.split(/\s+/);
  const t0   = toks[0];
  const m    = cliMode();

  // Universal: end / exit / ?
  if (t0 === 'end') {
    m.mode = 'exec';
    m.context = {};
    m.modeStack = [];
    return { output: '', prompt: buildPrompt() };
  }
  if (t0 === 'exit') {
    return handleExit(m);
  }
  if (raw === '?' || raw.endsWith(' ?')) {
    return { output: getHelp(m.mode, toks), prompt: buildPrompt() };
  }

  let out = '';
  switch (m.mode) {
    case 'exec':           out = execMode(toks, raw, lo);        break;
    case 'config':         out = configMode(toks, raw, lo);      break;
    case 'intf':           out = intfMode(toks, raw, lo);        break;
    case 'ospf':           out = ospfMode(toks, raw, lo);        break;
    case 'bgp':            out = bgpMode(toks, raw, lo);         break;
    case 'bgp-af':         out = bgpAfMode(toks, raw, lo);       break;
    case 'bgp-neighbor':   out = bgpNeighborMode(toks, raw, lo); break;
    case 'bgp-neighbor-af':out = bgpNbrAfMode(toks, raw, lo);    break;
    case 'vlan':           out = vlanMode(toks, raw, lo);        break;
    case 'vrf':            out = vrfMode(toks, raw, lo);         break;
    case 'vrf-af':         out = vrfAfMode(toks, raw, lo);       break;
    case 'nve':            out = nveMode(toks, raw, lo);         break;
    case 'nve-vni':        out = nveVniMode(toks, raw, lo);      break;
    default:               out = err('Invalid mode');
  }

  return { output: out, prompt: buildPrompt() };
}

function handleExit(m) {
  if (m.modeStack.length > 0) {
    const prev = m.modeStack.pop();
    m.mode = prev.mode;
    m.context = prev.context;
  } else {
    m.mode = 'exec';
    m.context = {};
  }
  return { output: '', prompt: buildPrompt() };
}

// ─── EXEC MODE ────────────────────────────────────────────────────────────────

function execMode(toks, raw, lo) {
  const dev = devState();

  // configure terminal
  if (/^conf(igure)?(\s+t(erminal)?)?$/.test(lo)) {
    cliMode().mode = 'config';
    return 'Enter configuration commands, one per line.  End with CNTL/Z.\n';
  }

  // show commands (sh / show)
  if (toks[0] === 'show' || toks[0] === 'sh') return showCmd(toks.slice(1), dev);

  // wr / write memory / copy running-config startup-config
  if (lo === 'wr' || lo === 'write memory' || lo === 'copy running-config startup-config') {
    if (typeof OBJECTIVES !== 'undefined') {
      OBJECTIVES.recheck();
      renderObjectives();
    }
    return '\n[########################################] 100%\nCopy complete.\n\n';
  }

  return err(`Invalid command: "${raw}"`);
}

// ─── SHOW COMMANDS ────────────────────────────────────────────────────────────

function showCmd(toks, dev) {
  const sub = toks.join(' ');

  if (!toks.length) return err('Incomplete command');

  // show version
  if (toks[0] === 'version') return showVersion(dev);

  // show running-config
  if (toks[0] === 'running-config' || toks[0] === 'run' || toks[0] === 'running') {
    if (toks[1] === 'interface' || toks[1] === 'int') {
      const name = normalizeIntf(toks.slice(2).join(' '));
      return showRunIntf(dev, name);
    }
    return showRunningConfig(dev);
  }

  // show ip ...
  if (toks[0] === 'ip') {
    if (toks[1] === 'interface' && (toks[2] === 'brief' || toks[2] === 'br')) return showIpIntBrief(dev);
    if (toks[1] === 'ospf') {
      if (toks[2] === 'neighbor' || toks[2] === 'neighbors') return showOspfNeighbors(dev);
      if (toks[2] === 'interface') return showOspfInterfaces(dev);
    }
    if (toks[1] === 'route') return showIpRoute(dev);
  }

  // show bgp l2vpn evpn summary
  if (toks[0] === 'bgp' && toks[1] === 'l2vpn' && toks[2] === 'evpn') {
    if (toks[3] === 'summary') return showBgpEvpnSummary(dev);
    return showBgpEvpnRoutes(dev);
  }

  // show nve peers
  if (toks[0] === 'nve') {
    if (toks[1] === 'peers') return showNvePeers(dev);
    if (toks[1] === 'vni')   return showNveVni(dev);
  }

  // show vlan brief
  if (toks[0] === 'vlan') {
    if (!toks[1] || toks[1] === 'brief') return showVlanBrief(dev);
  }

  // show interface nve 1
  if (toks[0] === 'interface' || toks[0] === 'interfaces') {
    const name = normalizeIntf(toks.slice(1).join(' '));
    return showInterface(dev, name);
  }

  // show feature
  if (toks[0] === 'feature') return showFeature(dev);

  return err(`Invalid command: "show ${toks.join(' ')}"`);
}

function showVersion(dev) {
  return `\n  Cisco Nexus Operating System (NX-OS) Software\n  Device: ${dev.hostname}\n  Model: Nexus 9300 (simulation)\n\n`;
}

function showFeature(dev) {
  const allFeatures = ['ospf','bgp','pim','nv overlay','vn-segment-vlan-based','interface-vlan','lacp','vpc'];
  let out = '\nFeature Name          Instance  State\n';
  out    += '────────────────────────────────────────\n';
  for (const f of allFeatures) {
    const enabled = dev.features.has(f);
    out += `${f.padEnd(22)}1         ${enabled ? 'enabled' : 'disabled'}\n`;
  }
  return out + '\n';
}

function showIpIntBrief(dev) {
  let out = '\nIP Interface Status for VRF "default" (1)\n';
  out    += 'Interface            IP Address        Interface Status\n';
  for (const [name, intf] of Object.entries(dev.interfaces)) {
    if (intf.vrfMember) continue; // non-default VRF
    const ip = intf.ip ? intf.ip.split('/')[0] : 'unassigned';
    const status = intf.shutdown ? 'admin-down' : (intf.ip ? 'protocol-up/link-up' : 'protocol-down/link-down');
    out += `${name.padEnd(21)}${ip.padEnd(18)}${status}\n`;
  }
  return out + '\n';
}

function showOspfNeighbors(dev) {
  if (!dev.features.has('ospf')) return err('OSPF feature not enabled');
  let out = '\n OSPF Process UNDERLAY VRFs: default\n';
  out    += ' Total number of neighbors: ';

  // Simulate neighbors based on OSPF-configured p2p links
  const neighbors = [];
  const fabric = FABRIC.devices[dev.hostname];
  for (const link of (fabric.links || [])) {
    const intfName = link.intf;
    const intf = dev.interfaces[intfName] || dev.interfaces[normalizeIntf(intfName)];
    if (intf && intf.ospfProcess && !intf.shutdown) {
      const peerDev = FABRIC.devices[link.peer];
      if (peerDev) {
        const peerState = STATE.devices[link.peer];
        const peerIntf  = peerState.interfaces[link.peerIntf] || peerState.interfaces[normalizeIntf(link.peerIntf)];
        if (peerIntf && peerIntf.ospfProcess && !peerIntf.shutdown) {
          const peerLo0 = peerState.interfaces['loopback0'];
          const routerId = peerLo0 && peerLo0.ip ? peerLo0.ip.split('/')[0] : '0.0.0.0';
          const peerIp   = link.ip.split('/')[0].replace(/\d+$/, m => String(Number(m) ^ 1));
          neighbors.push({ routerId, address: peerIp, state: 'FULL', intf: intfName });
        }
      }
    }
  }

  out += neighbors.length + '\n\n';
  if (neighbors.length === 0) {
    out += ' (no OSPF neighbors — check interface OSPF config and no shutdown)\n';
  } else {
    out += ` ${'Neighbor ID'.padEnd(16)} ${'Pri'.padEnd(4)} ${'State'.padEnd(12)} ${'Dead Time'.padEnd(10)} ${'Address'.padEnd(16)} Interface\n`;
    for (const n of neighbors) {
      out += ` ${n.routerId.padEnd(16)} ${'1'.padEnd(4)} ${n.state.padEnd(12)} ${'00:00:35'.padEnd(10)} ${n.address.padEnd(16)} ${n.intf}\n`;
    }
  }
  return out + '\n';
}

function showOspfInterfaces(dev) {
  if (!dev.features.has('ospf')) return err('OSPF feature not enabled');
  let out = '\n OSPF Process UNDERLAY VRFs: default\n\n';
  let found = false;
  for (const [name, intf] of Object.entries(dev.interfaces)) {
    if (!intf.ospfProcess) continue;
    found = true;
    const ip = intf.ip || 'unassigned';
    const state = intf.shutdown ? 'DOWN' : 'UP';
    out += ` ${name} — ${ip} — Area ${intf.ospfArea || '0.0.0.0'} — ${state}\n`;
    out += `   Network type: ${intf.ospfNetwork || 'BROADCAST'}, Cost: 1\n\n`;
  }
  if (!found) out += ' No OSPF interfaces configured\n\n';
  return out;
}

function showBgpEvpnSummary(dev) {
  if (!dev.bgp) return err('BGP not configured');
  const b = dev.bgp;
  let out = `\nBGP summary information for VRF default, address family L2VPN EVPN\n`;
  out    += `BGP router identifier ${b.routerId || '0.0.0.0'}, local AS number ${b.asn}\n`;
  out    += `BGP table version is 1\n\n`;
  out    += `${'Neighbor'.padEnd(18)} ${'V'.padEnd(3)} ${'AS'.padEnd(8)} ${'MsgRcvd'.padEnd(9)} ${'MsgSent'.padEnd(9)} ${'Up/Down'.padEnd(10)} ${'State/PfxRcd'}\n`;

  for (const [addr, nbr] of Object.entries(b.neighbors || {})) {
    if (!nbr.afL2vpnEvpn) continue;
    // Check if peer is also configured
    const peerHost = findHostByLoopback(addr);
    const peerDev  = peerHost ? STATE.devices[peerHost] : null;
    const up = peerDev && peerDev.bgp && peerDev.bgp.neighbors && peerDev.bgp.neighbors[
      devState().interfaces['loopback0']?.ip?.split('/')[0]
    ];
    const state = up ? '0' : 'Idle';
    const upDown = up ? '00:05:32' : 'never';
    out += `${addr.padEnd(18)} ${'4'.padEnd(3)} ${nbr.remoteAs.padEnd(8)} ${(up?'10':'0').padEnd(9)} ${(up?'10':'0').padEnd(9)} ${upDown.padEnd(10)} ${state}\n`;
  }
  return out + '\n';
}

function showBgpEvpnRoutes(dev) {
  return '\nBGP routing table information for VRF default, address family L2VPN EVPN\n(No routes — configure NVE and VNIs to generate EVPN routes)\n\n';
}

function showNvePeers(dev) {
  if (!dev.nve) return err('NVE interface not configured');
  let out = '\nInterface  Peer-IP          Up/Down    VNI    Router-MAC\n';

  // Simulate peers from other configured leaves
  const leaves = Object.entries(FABRIC.devices)
    .filter(([n, d]) => d.type === 'leaf' && n !== STATE.activeDevice);

  let found = false;
  for (const [peerName, peerFab] of leaves) {
    const peerDev = STATE.devices[peerName];
    if (!peerDev.nve || peerDev.nve.shutdown) continue;
    if (!dev.nve || dev.nve.shutdown) continue;
    const peerIp = (peerDev.interfaces['loopback1']?.ip || '').split('/')[0] || peerFab.loopback1.split('/')[0];
    out += `nve1       ${peerIp.padEnd(17)} 00:10:00  -      0050.56ff.${Math.floor(Math.random()*0xffff).toString(16).padStart(4,'0')}\n`;
    found = true;
  }
  if (!found) out += '(no NVE peers — check NVE source, BGP EVPN, and peer NVE config)\n';
  return out + '\n';
}

function showNveVni(dev) {
  if (!dev.nve) return err('NVE interface not configured');
  let out = '\nCodes: CP - Control Plane  DP - Data Plane  UC - Unicast  MC - Multicast\n\n';
  out    += `${'Interface'.padEnd(12)} ${'VNI'.padEnd(10)} ${'Multicast-group'.padEnd(18)} ${'State'.padEnd(8)} Mode  BD    cfg vrf\n`;
  out    += '─'.repeat(75) + '\n';

  for (const [vni, mbr] of Object.entries(dev.nve.members || {})) {
    const state = dev.nve.shutdown ? 'Down' : 'Up';
    if (mbr.associateVrf) {
      out += `${'nve1'.padEnd(12)} ${vni.padEnd(10)} ${'n/a'.padEnd(18)} ${state.padEnd(8)} CP    n/a   -\n`;
    } else {
      const mcast = mbr.mcastGroup || 'n/a';
      const vlan  = findVlanForVni(dev, Number(vni));
      out += `${'nve1'.padEnd(12)} ${vni.padEnd(10)} ${mcast.padEnd(18)} ${state.padEnd(8)} MC    ${String(vlan || '-').padEnd(6)}-\n`;
    }
  }
  return out + '\n';
}

function showVlanBrief(dev) {
  let out = '\nVLAN  Name                       Status    Ports\n';
  out    += '────  ─────────────────────────  ────────  ─────────────────────────\n';
  out    += `1     default                    active    \n`;
  for (const [id, vlan] of Object.entries(dev.vlans)) {
    out += `${String(id).padEnd(6)}${(vlan.name || '').padEnd(27)}active    \n`;
  }
  return out + '\n';
}

function showInterface(dev, name) {
  const intf = dev.interfaces[name];
  if (!intf) return err(`Interface ${name} not found`);
  const status = intf.shutdown ? 'admin down' : 'up';
  let out = `\n${name} is ${status}\n`;
  out += `  Hardware is ${intf.type === 'loopback' ? 'Loopback' : '100/1000/10000 Ethernet'}\n`;
  if (intf.ip) {
    const [addr, prefix] = intf.ip.split('/');
    out += `  Internet Address is ${intf.ip}\n`;
  } else {
    out += `  No Internet Protocol address assigned\n`;
  }
  if (intf.description) out += `  Description: ${intf.description}\n`;
  return out + '\n';
}

function showRunningConfig(dev) {
  let out = '\n!Running configuration\n!\nversion 10.3(2)\n!\n';
  out += `hostname ${dev.hostname}\n!\n`;

  if (dev.features.size > 0) {
    for (const f of dev.features) out += `feature ${f}\n`;
    out += '!\n';
  }

  if (dev.nvOverlayEvpn) out += 'nv overlay evpn\n!\n';
  if (dev.anycastGwMac) out += `fabric forwarding anycast-gateway-mac ${dev.anycastGwMac}\n!\n`;

  for (const rp of dev.pimRp) out += `ip pim rp-address ${rp.address}\n`;
  if (dev.pimSsmRange) out += `ip pim ssm range ${dev.pimSsmRange}\n`;
  if (dev.pimRp.length || dev.pimSsmRange) out += '!\n';

  for (const [id, vlan] of Object.entries(dev.vlans)) {
    out += `vlan ${id}\n`;
    if (vlan.name) out += `  name ${vlan.name}\n`;
    if (vlan.vnSegment) out += `  vn-segment ${vlan.vnSegment}\n`;
    out += '!\n';
  }

  for (const [name, intf] of Object.entries(dev.interfaces)) {
    out += `interface ${name}\n`;
    if (intf.description) out += `  description ${intf.description}\n`;
    if (intf.noSwitchport) out += `  no switchport\n`;
    if (intf.vrfMember) out += `  vrf member ${intf.vrfMember}\n`;
    if (intf.ip) {
      const [addr, prefix] = intf.ip.split('/');
      out += `  ip address ${addr} ${prefixToMask(prefix)}\n`;
    }
    if (intf.ospfProcess) out += `  ip router ospf ${intf.ospfProcess} area ${intf.ospfArea}\n`;
    if (intf.ospfNetwork) out += `  ip ospf network ${intf.ospfNetwork}\n`;
    if (intf.pim) out += `  ip pim sparse-mode\n`;
    if (intf.anycastGw) out += `  fabric forwarding mode anycast-gateway\n`;
    if (!intf.shutdown) out += `  no shutdown\n`;
    out += '!\n';
  }

  for (const [proc, ospf] of Object.entries(dev.ospf)) {
    out += `router ospf ${proc}\n`;
    if (ospf.routerId) out += `  router-id ${ospf.routerId}\n`;
    if (ospf.passiveDefault) out += `  passive-interface default\n`;
    for (const i of (ospf.noPassiveInterfaces || [])) out += `  no passive-interface ${i}\n`;
    out += '!\n';
  }

  if (dev.bgp) {
    const b = dev.bgp;
    out += `router bgp ${b.asn}\n`;
    if (b.routerId) out += `  router-id ${b.routerId}\n`;
    for (const [addr, nbr] of Object.entries(b.neighbors || {})) {
      out += `  neighbor ${addr} remote-as ${nbr.remoteAs}\n`;
      if (nbr.updateSource) out += `    update-source ${nbr.updateSource}\n`;
      if (nbr.afL2vpnEvpn) {
        out += `    address-family l2vpn evpn\n`;
        if (nbr.afL2vpnEvpn.rrClient) out += `      route-reflector-client\n`;
        if (nbr.afL2vpnEvpn.sendCommunityExtended) out += `      send-community extended\n`;
        out += `    !\n`;
      }
    }
    if (b.afL2vpnEvpn) {
      out += `  address-family l2vpn evpn\n`;
      if (b.afL2vpnEvpn.retainRtAll) out += `    retain route-target all\n`;
      out += `  !\n`;
    }
    out += '!\n';
  }

  if (dev.nve) {
    const nve = dev.nve;
    out += `interface nve1\n`;
    if (nve.sourceIntf) out += `  source-interface ${nve.sourceIntf}\n`;
    if (nve.hostReachability) out += `  host-reachability protocol ${nve.hostReachability}\n`;
    for (const [vni, mbr] of Object.entries(nve.members || {})) {
      out += `  member vni ${vni}`;
      if (mbr.associateVrf) {
        out += `\n    associate-vrf\n`;
      } else {
        out += `\n`;
        if (mbr.mcastGroup) out += `    mcast-group ${mbr.mcastGroup}\n`;
        if (mbr.suppressArp) out += `    suppress-arp\n`;
      }
    }
    if (!nve.shutdown) out += `  no shutdown\n`;
    out += '!\n';
  }

  for (const [vrfName, vrf] of Object.entries(dev.vrfs)) {
    out += `vrf context ${vrfName}\n`;
    if (vrf.vni) out += `  vni ${vrf.vni}\n`;
    if (vrf.rd) out += `  rd ${vrf.rd}\n`;
    if (vrf.afIpv4) {
      out += `  address-family ipv4 unicast\n`;
      if (vrf.afIpv4.rtBothAutoEvpn) out += `    route-target both auto evpn\n`;
      out += `  !\n`;
    }
    out += '!\n';
  }

  out += 'end\n';
  return out;
}

function showRunIntf(dev, name) {
  const intf = dev.interfaces[name];
  if (!intf) return err(`Interface ${name} not found in running config`);
  let out = `\ninterface ${name}\n`;
  if (intf.description) out += `  description ${intf.description}\n`;
  if (intf.noSwitchport) out += `  no switchport\n`;
  if (intf.vrfMember) out += `  vrf member ${intf.vrfMember}\n`;
  if (intf.ip) {
    const [addr, prefix] = intf.ip.split('/');
    out += `  ip address ${addr} ${prefixToMask(prefix)}\n`;
  }
  if (intf.ospfProcess) out += `  ip router ospf ${intf.ospfProcess} area ${intf.ospfArea}\n`;
  if (intf.ospfNetwork) out += `  ip ospf network ${intf.ospfNetwork}\n`;
  if (intf.pim) out += `  ip pim sparse-mode\n`;
  if (intf.anycastGw) out += `  fabric forwarding mode anycast-gateway\n`;
  if (!intf.shutdown) out += `  no shutdown\n`;
  return out + '\n';
}

function showIpRoute(dev) {
  return '\nIP Route Table for VRF "default"\n(Route table is simulated; configure OSPF to see learned routes)\n\n';
}

// ─── CONFIG MODE ──────────────────────────────────────────────────────────────

function configMode(toks, raw, lo) {
  const dev = devState();
  const m = cliMode();

  // hostname
  if (toks[0] === 'hostname' && toks[1]) {
    dev.hostname = toks.slice(1).join(' ').toUpperCase();
    return '';
  }

  // feature / no feature
  if (toks[0] === 'feature') {
    const feat = toks.slice(1).join(' ');
    if (!feat) return err('Incomplete command');
    dev.features.add(feat);
    return '';
  }
  if (toks[0] === 'no' && toks[1] === 'feature') {
    const feat = toks.slice(2).join(' ');
    dev.features.delete(feat);
    return '';
  }

  // nv overlay evpn
  if (lo === 'nv overlay evpn') {
    if (!dev.features.has('nv overlay')) return err('feature nv overlay not enabled');
    dev.nvOverlayEvpn = true;
    return '';
  }

  // fabric forwarding anycast-gateway-mac
  if (lo.startsWith('fabric forwarding anycast-gateway-mac ')) {
    dev.anycastGwMac = toks[3];
    return '';
  }

  // ip pim rp-address
  if (toks[0] === 'ip' && toks[1] === 'pim' && toks[2] === 'rp-address') {
    if (!dev.features.has('pim')) return err('feature pim not enabled');
    const addr = toks[3];
    if (!addr) return err('Incomplete command');
    if (!dev.pimRp.find(r => r.address === addr)) dev.pimRp.push({ address: addr });
    return '';
  }

  // ip pim ssm range
  if (toks[0] === 'ip' && toks[1] === 'pim' && toks[2] === 'ssm' && toks[3] === 'range') {
    if (!dev.features.has('pim')) return err('feature pim not enabled');
    dev.pimSsmRange = toks[4];
    return '';
  }

  // interface
  if (toks[0] === 'interface' || toks[0] === 'int') {
    const rawName = toks.slice(1).join(' ');
    const name = normalizeIntf(rawName);
    getOrCreateIntf(dev, rawName);
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'intf';
    m.context = { intf: name };
    return '';
  }

  // router ospf
  if (toks[0] === 'router' && toks[1] === 'ospf') {
    if (!dev.features.has('ospf')) return err('feature ospf not enabled');
    const proc = raw.trim().split(/\s+/)[2] || 'UNDERLAY';  // preserve case
    if (!dev.ospf[proc]) dev.ospf[proc] = { routerId: null, passiveDefault: false, noPassiveInterfaces: [] };
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'ospf';
    m.context = { ospfProc: proc };
    return '';
  }

  // router bgp
  if (toks[0] === 'router' && toks[1] === 'bgp') {
    if (!dev.features.has('bgp')) return err('feature bgp not enabled');
    const asn = toks[2];
    if (!dev.bgp) dev.bgp = { asn, routerId: null, neighbors: {}, afL2vpnEvpn: null };
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'bgp';
    m.context = { bgpAsn: asn };
    return '';
  }

  // vlan
  if (toks[0] === 'vlan') {
    const id = parseInt(toks[1]);
    if (isNaN(id)) return err('Invalid VLAN ID');
    if (!dev.vlans[id]) dev.vlans[id] = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'vlan';
    m.context = { vlanId: id };
    return '';
  }

  // vrf context
  if (toks[0] === 'vrf' && toks[1] === 'context') {
    const name = raw.trim().split(/\s+/)[2];  // preserve case
    if (!name) return err('Incomplete command');
    if (!dev.vrfs[name]) dev.vrfs[name] = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'vrf';
    m.context = { vrfName: name };
    return '';
  }

  return err(`Invalid command: "${raw}"`);
}

// ─── INTERFACE MODE ───────────────────────────────────────────────────────────

function intfMode(toks, raw, lo) {
  const dev  = devState();
  const m    = cliMode();
  const name = m.context.intf;
  const intf = dev.interfaces[name];
  if (!intf) return err(`Interface ${name} not found`);

  if (toks[0] === 'no' && toks[1] === 'shutdown') { intf.shutdown = false; return ''; }
  if (toks[0] === 'shutdown') { intf.shutdown = true; return ''; }

  if (toks[0] === 'description') {
    intf.description = toks.slice(1).join(' ');
    return '';
  }

  if (toks[0] === 'no' && toks[1] === 'switchport') { intf.noSwitchport = true; return ''; }
  if (toks[0] === 'switchport') { intf.noSwitchport = false; return ''; }

  if (toks[0] === 'mtu') { return ''; } // accepted, not tracked

  if (toks[0] === 'medium' && toks[1] === 'p2p') { return ''; } // accepted

  if (toks[0] === 'ip' && toks[1] === 'address') {
    if (!toks[2]) return err('Incomplete command');
    if (toks[2].includes('/')) {
      intf.ip = toks[2];
    } else {
      const mask = toks[3];
      if (!mask) return err('Incomplete command');
      intf.ip = ipWithPrefix(toks[2], mask);
    }
    return '';
  }

  // ip ospf network <type>  — must check before general "ip ospf" handler
  if (toks[0] === 'ip' && toks[1] === 'ospf' && toks[2] === 'network') {
    intf.ospfNetwork = toks.slice(3).join(' ') || 'point-to-point';
    return '';
  }

  // ip router ospf <proc> area <area>  OR  ip ospf <proc> area <area>
  if (toks[0] === 'ip' && (toks[1] === 'router' || toks[1] === 'ospf')) {
    const origToks = raw.trim().split(/\s+/);
    const rest = toks[1] === 'router' ? origToks.slice(2) : origToks.slice(1);
    if (rest[0].toLowerCase() !== 'ospf') return err('Invalid command');
    const proc = rest[1];  // preserve original case (e.g. "UNDERLAY")
    const area = rest[3];
    if (!dev.features.has('ospf')) return err('feature ospf not enabled');
    intf.ospfProcess = proc;
    intf.ospfArea    = area || '0.0.0.0';
    return '';
  }

  if (lo === 'ip pim sparse-mode') {
    if (!dev.features.has('pim')) return err('feature pim not enabled');
    intf.pim = true;
    return '';
  }
  if (lo === 'no ip pim sparse-mode') { intf.pim = false; return ''; }

  if (toks[0] === 'vrf' && toks[1] === 'member') {
    intf.vrfMember = toks[2];
    return '';
  }

  if (lo === 'fabric forwarding mode anycast-gateway') {
    intf.anycastGw = true;
    return '';
  }

  // Enter NVE mode from within interface nve1
  if (name.startsWith('nve') && (toks[0] === 'source-interface' || toks[0] === 'host-reachability' || toks[0] === 'member')) {
    return nveMode(toks, raw, lo);
  }

  return err(`Invalid command: "${raw}"`);
}

// ─── OSPF MODE ────────────────────────────────────────────────────────────────

function ospfMode(toks, raw, lo) {
  const dev  = devState();
  const proc = cliMode().context.ospfProc;
  const ospf = dev.ospf[proc];
  if (!ospf) return err('OSPF process not found');

  if (toks[0] === 'router-id') { ospf.routerId = toks[1]; return ''; }
  if (lo === 'passive-interface default') { ospf.passiveDefault = true; return ''; }
  if (toks[0] === 'no' && toks[1] === 'passive-interface') {
    ospf.noPassiveInterfaces = ospf.noPassiveInterfaces || [];
    const i = toks[2];
    if (i && !ospf.noPassiveInterfaces.includes(i)) ospf.noPassiveInterfaces.push(i);
    return '';
  }

  return err(`Invalid command: "${raw}"`);
}

// ─── BGP MODE ─────────────────────────────────────────────────────────────────

function bgpMode(toks, raw, lo) {
  const dev = devState();
  const m   = cliMode();
  const b   = dev.bgp;

  if (toks[0] === 'router-id') { b.routerId = toks[1]; return ''; }

  // address-family l2vpn evpn
  if (lo === 'address-family l2vpn evpn') {
    if (!b.afL2vpnEvpn) b.afL2vpnEvpn = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'bgp-af';
    return '';
  }

  // neighbor <addr> remote-as / update-source / route-reflector-client / address-family
  if (toks[0] === 'neighbor') {
    const addr = toks[1];
    if (!addr) return err('Incomplete command');
    if (!b.neighbors[addr]) b.neighbors[addr] = { remoteAs: null };
    const nbr = b.neighbors[addr];

    if (toks[2] === 'remote-as') { nbr.remoteAs = toks[3]; return ''; }
    if (toks[2] === 'update-source') { nbr.updateSource = toks[3]; return ''; }
    if (toks[2] === 'route-reflector-client') { nbr.rrClient = true; return ''; }
    if (lo.includes('address-family l2vpn evpn')) {
      if (!nbr.afL2vpnEvpn) nbr.afL2vpnEvpn = {};
      m.modeStack.push({ mode: m.mode, context: { ...m.context } });
      m.mode = 'bgp-neighbor-af';
      m.context = { ...m.context, bgpNeighbor: addr };
      return '';
    }
    if (toks[2] === 'inherit') return ''; // peer templates - accepted, not tracked

    // entering neighbor sub-mode (NX-OS style)
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'bgp-neighbor';
    m.context = { ...m.context, bgpNeighbor: addr };
    return '';
  }

  // template peer
  if (toks[0] === 'template' && toks[1] === 'peer') return '';

  return err(`Invalid command: "${raw}"`);
}

function bgpAfMode(toks, raw, lo) {
  const dev = devState();
  const b   = dev.bgp;
  if (!b.afL2vpnEvpn) b.afL2vpnEvpn = {};
  if (lo === 'retain route-target all') { b.afL2vpnEvpn.retainRtAll = true; return ''; }
  return err(`Invalid command: "${raw}"`);
}

function bgpNeighborMode(toks, raw, lo) {
  const dev  = devState();
  const m    = cliMode();
  const addr = m.context.bgpNeighbor;
  const nbr  = dev.bgp.neighbors[addr];

  if (toks[0] === 'remote-as') { nbr.remoteAs = toks[1]; return ''; }
  if (toks[0] === 'update-source') { nbr.updateSource = toks[1]; return ''; }
  if (toks[0] === 'route-reflector-client') { nbr.rrClient = true; return ''; }
  if (lo === 'address-family l2vpn evpn') {
    if (!nbr.afL2vpnEvpn) nbr.afL2vpnEvpn = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'bgp-neighbor-af';
    return '';
  }
  if (toks[0] === 'inherit') return '';

  return err(`Invalid command: "${raw}"`);
}

function bgpNbrAfMode(toks, raw, lo) {
  const dev  = devState();
  const m    = cliMode();
  const addr = m.context.bgpNeighbor;
  const nbr  = dev.bgp?.neighbors?.[addr];
  if (!nbr?.afL2vpnEvpn) return err('Neighbor AF not initialized');

  if (toks[0] === 'route-reflector-client') { nbr.afL2vpnEvpn.rrClient = true; return ''; }
  if (lo.startsWith('send-community')) { nbr.afL2vpnEvpn.sendCommunityExtended = true; return ''; }

  return err(`Invalid command: "${raw}"`);
}

// ─── VLAN MODE ────────────────────────────────────────────────────────────────

function vlanMode(toks, raw, lo) {
  const dev  = devState();
  const id   = cliMode().context.vlanId;
  const vlan = dev.vlans[id];
  if (!vlan) return err('VLAN not found');

  if (toks[0] === 'name')       { vlan.name = toks.slice(1).join(' '); return ''; }
  if (toks[0] === 'vn-segment') {
    if (!dev.features.has('vn-segment-vlan-based')) return err('feature vn-segment-vlan-based not enabled');
    vlan.vnSegment = parseInt(toks[1]);
    return '';
  }
  if (toks[0] === 'state')      { return ''; } // accepted

  return err(`Invalid command: "${raw}"`);
}

// ─── VRF MODE ─────────────────────────────────────────────────────────────────

function vrfMode(toks, raw, lo) {
  const dev     = devState();
  const m       = cliMode();
  const vrfName = m.context.vrfName;
  const vrf     = dev.vrfs[vrfName];

  if (toks[0] === 'vni')  { vrf.vni = parseInt(toks[1]); return ''; }
  if (toks[0] === 'rd')   { vrf.rd  = toks[1]; return ''; }

  if (lo.startsWith('address-family ipv4')) {
    if (!vrf.afIpv4) vrf.afIpv4 = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'vrf-af';
    return '';
  }

  return err(`Invalid command: "${raw}"`);
}

function vrfAfMode(toks, raw, lo) {
  const dev     = devState();
  const m       = cliMode();
  const vrfName = m.context.vrfName;
  const vrf     = dev.vrfs[vrfName];

  if (lo.startsWith('route-target both auto evpn') || lo === 'route-target both auto') {
    if (!vrf.afIpv4) vrf.afIpv4 = {};
    vrf.afIpv4.rtBothAutoEvpn = true;
    return '';
  }
  if (lo.startsWith('route-target')) { return ''; } // accept other rt configs

  return err(`Invalid command: "${raw}"`);
}

// ─── NVE MODE ─────────────────────────────────────────────────────────────────

function nveMode(toks, raw, lo) {
  const dev = devState();
  const m   = cliMode();

  if (!dev.nve) dev.nve = { sourceIntf: null, hostReachability: null, shutdown: true, members: {} };

  if (toks[0] === 'source-interface') {
    dev.nve.sourceIntf = normalizeIntf(toks[1]);
    return '';
  }
  if (toks[0] === 'host-reachability' && toks[1] === 'protocol') {
    dev.nve.hostReachability = toks[2];
    return '';
  }
  if (toks[0] === 'no' && toks[1] === 'shutdown') { dev.nve.shutdown = false; return ''; }
  if (toks[0] === 'shutdown') { dev.nve.shutdown = true; return ''; }

  if (toks[0] === 'member' && toks[1] === 'vni') {
    const vni = parseInt(toks[2]);
    if (isNaN(vni)) return err('Invalid VNI');
    if (!dev.nve.members[vni]) dev.nve.members[vni] = {};
    m.modeStack.push({ mode: m.mode, context: { ...m.context } });
    m.mode = 'nve-vni';
    m.context = { ...m.context, nveVni: vni };
    return '';
  }

  return err(`Invalid command: "${raw}"`);
}

function nveVniMode(toks, raw, lo) {
  const dev = devState();
  const m   = cliMode();
  const vni = m.context.nveVni;
  const mbr = dev.nve.members[vni];
  if (!mbr) return err('VNI member not found');

  if (toks[0] === 'mcast-group') { mbr.mcastGroup = toks[1]; return ''; }
  if (toks[0] === 'suppress-arp') { mbr.suppressArp = true; return ''; }
  if (toks[0] === 'associate-vrf') { mbr.associateVrf = true; return ''; }
  if (toks[0] === 'ingress-replication' && toks[1] === 'protocol' && toks[2] === 'bgp') {
    mbr.ingressReplicationBgp = true; return '';
  }

  return err(`Invalid command: "${raw}"`);
}

// ─── HELP ─────────────────────────────────────────────────────────────────────

function getHelp(mode) {
  const helps = {
    exec: `  configure terminal  Enter configuration mode\n  show ...            Display system information\n  end                 Return to exec mode\n`,
    config: `  hostname <name>           Set device hostname\n  feature <name>            Enable a feature\n  interface <intf>          Enter interface config\n  router ospf <proc>        Configure OSPF\n  router bgp <asn>          Configure BGP\n  vlan <id>                 Configure VLAN\n  vrf context <name>        Configure VRF\n  nv overlay evpn           Enable VXLAN EVPN\n  fabric forwarding ...     Anycast gateway MAC\n  ip pim rp-address <addr>  Set PIM RP\n  end                       Return to exec\n`,
    intf: `  ip address <addr> <mask>  Set IP address\n  ip router ospf <proc> area <area>  Enable OSPF\n  ip ospf network point-to-point     Set network type\n  ip pim sparse-mode        Enable PIM\n  no switchport             Set L3 mode\n  no shutdown               Bring interface up\n  vrf member <name>         Assign to VRF\n  exit                      Back to config\n`,
  };
  return '\n' + (helps[mode] || '  No help available for this mode\n') + '\n';
}

// ─── UTILITIES ────────────────────────────────────────────────────────────────

function findHostByLoopback(ip) {
  for (const [name, dev] of Object.entries(STATE.devices)) {
    const lo0 = dev.interfaces['loopback0'];
    if (lo0 && lo0.ip && lo0.ip.split('/')[0] === ip) return name;
  }
  return null;
}

function findVlanForVni(dev, vni) {
  for (const [id, vlan] of Object.entries(dev.vlans)) {
    if (vlan.vnSegment === vni) return id;
  }
  return null;
}
