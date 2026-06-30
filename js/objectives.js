// Objective definitions and validation logic
// Each objective has id, title, description, steps[], and a check() function

const OBJECTIVES = {
  list: [
    {
      id: 'features',
      title: '1. Enable Required Features',
      desc: 'Enable ospf, bgp, pim, nv overlay, vn-segment-vlan-based, and interface-vlan on ALL devices.',
      hint: 'Try: feature ospf\n      feature bgp\n      feature pim\n      feature nv overlay\n      feature vn-segment-vlan-based\n      feature interface-vlan',
      check() {
        return Object.entries(STATE.devices).every(([, dev]) =>
          FABRIC.requiredFeatures.every(f => dev.features.has(f))
        );
      },
      progress() {
        let done = 0, total = 0;
        for (const [, dev] of Object.entries(STATE.devices)) {
          for (const f of FABRIC.requiredFeatures) {
            total++;
            if (dev.features.has(f)) done++;
          }
        }
        return { done, total };
      },
    },
    {
      id: 'loopbacks',
      title: '2. Configure Loopbacks',
      desc: 'Set IP addresses on loopback0 (router-id) and loopback1 (VTEP source) on all devices.',
      hint: 'Loopback IPs:\n  SPINE-1 Lo0: 10.0.0.1/32  Lo1: 10.1.0.1/32\n  SPINE-2 Lo0: 10.0.0.2/32  Lo1: 10.1.0.2/32\n  LEAF-1  Lo0: 10.0.0.3/32  Lo1: 10.1.0.3/32\n  LEAF-2  Lo0: 10.0.0.4/32  Lo1: 10.1.0.4/32',
      check() {
        return Object.entries(FABRIC.devices).every(([name, fab]) => {
          const dev = STATE.devices[name];
          const lo0 = dev.interfaces['loopback0'];
          const lo1 = dev.interfaces['loopback1'];
          return lo0?.ip === fab.loopback0 && lo1?.ip === fab.loopback1;
        });
      },
      progress() {
        let done = 0, total = 0;
        for (const [name, fab] of Object.entries(FABRIC.devices)) {
          const dev = STATE.devices[name];
          total += 2;
          if (dev.interfaces['loopback0']?.ip === fab.loopback0) done++;
          if (dev.interfaces['loopback1']?.ip === fab.loopback1) done++;
        }
        return { done, total };
      },
    },
    {
      id: 'underlay',
      title: '3. Configure Underlay (OSPF)',
      desc: 'Configure p2p Ethernet links with IPs and enable OSPF UNDERLAY area 0 on all links and loopbacks.',
      hint: 'P2P link IPs:\n  SPINE-1 Eth1/1 ↔ LEAF-1 Eth1/1: 10.10.1.0/31\n  SPINE-1 Eth1/2 ↔ LEAF-2 Eth1/1: 10.10.1.2/31\n  SPINE-2 Eth1/1 ↔ LEAF-1 Eth1/2: 10.10.1.4/31\n  SPINE-2 Eth1/2 ↔ LEAF-2 Eth1/2: 10.10.1.6/31\n\nFor each Ethernet:\n  no switchport\n  ip address <ip> <mask>\n  ip router ospf UNDERLAY area 0\n  ip ospf network point-to-point\n  no shutdown\n\nFor each loopback:\n  ip router ospf UNDERLAY area 0',
      check() {
        return Object.entries(FABRIC.devices).every(([name, fab]) => {
          const dev = STATE.devices[name];
          // Check p2p links have IP, OSPF, and are not shutdown
          for (const link of fab.links) {
            const intf = dev.interfaces[link.intf];
            if (!intf) return false;
            if (intf.ip !== link.ip) return false;
            if (!intf.ospfProcess) return false;
            if (intf.shutdown) return false;
          }
          // Check Lo0 has OSPF
          const lo0 = dev.interfaces['loopback0'];
          if (!lo0?.ospfProcess) return false;
          return true;
        });
      },
      progress() {
        let done = 0, total = 0;
        for (const [name, fab] of Object.entries(FABRIC.devices)) {
          const dev = STATE.devices[name];
          for (const link of fab.links) {
            total += 3; // ip, ospf, no shutdown
            const intf = dev.interfaces[link.intf];
            if (intf?.ip === link.ip)   done++;
            if (intf?.ospfProcess)       done++;
            if (intf && !intf.shutdown)  done++;
          }
          total++;
          if (dev.interfaces['loopback0']?.ospfProcess) done++;
        }
        return { done, total };
      },
    },
    {
      id: 'pim',
      title: '4. Configure PIM Sparse-Mode',
      desc: 'Enable PIM sparse-mode on all OSPF interfaces. Set RP address to 10.0.0.1 on all devices.',
      hint: 'Global config:\n  ip pim rp-address 10.0.0.1\n\nOn each interface with OSPF:\n  ip pim sparse-mode',
      check() {
        return Object.entries(FABRIC.devices).every(([name, fab]) => {
          const dev = STATE.devices[name];
          if (!dev.pimRp.find(r => r.address === FABRIC.global.pimRp)) return false;
          // Check PIM on loopback0, loopback1, and all p2p links
          const intfsToCheck = ['loopback0', 'loopback1', ...fab.links.map(l => l.intf)];
          return intfsToCheck.every(n => dev.interfaces[n]?.pim);
        });
      },
      progress() {
        let done = 0, total = 0;
        for (const [name, fab] of Object.entries(FABRIC.devices)) {
          const dev = STATE.devices[name];
          total++;
          if (dev.pimRp.find(r => r.address === FABRIC.global.pimRp)) done++;
          const intfsToCheck = ['loopback0', 'loopback1', ...fab.links.map(l => l.intf)];
          for (const n of intfsToCheck) {
            total++;
            if (dev.interfaces[n]?.pim) done++;
          }
        }
        return { done, total };
      },
    },
    {
      id: 'bgp',
      title: '5. Configure MP-BGP EVPN',
      desc: 'Configure iBGP ASN 65001. Spines are route-reflectors. All neighbors use loopback0 as update-source.',
      hint: 'On SPINE-1 and SPINE-2:\n  router bgp 65001\n    router-id 10.0.0.x\n    address-family l2vpn evpn\n      retain route-target all\n    !\n    neighbor 10.0.0.3 remote-as 65001\n      update-source loopback0\n      address-family l2vpn evpn\n        route-reflector-client\n        send-community extended\n\nOn LEAF-1 and LEAF-2:\n  router bgp 65001\n    router-id 10.0.0.x\n    neighbor 10.0.0.1 remote-as 65001\n      update-source loopback0\n      address-family l2vpn evpn\n        send-community extended',
      check() {
        return Object.entries(FABRIC.devices).every(([name, fab]) => {
          const dev = STATE.devices[name];
          if (!dev.bgp) return false;
          if (dev.bgp.asn !== '65001') return false;
          // All expected neighbors configured with update-source and l2vpn evpn AF
          return fab.bgpNeighbors.every(addr => {
            const nbr = dev.bgp.neighbors[addr];
            return nbr && nbr.remoteAs === '65001' && nbr.updateSource && nbr.afL2vpnEvpn;
          });
        });
      },
      progress() {
        let done = 0, total = 0;
        for (const [name, fab] of Object.entries(FABRIC.devices)) {
          const dev = STATE.devices[name];
          total++; // bgp configured
          if (dev.bgp?.asn === '65001') done++;
          for (const addr of fab.bgpNeighbors) {
            total += 3; // remoteAs, updateSource, afL2vpnEvpn
            const nbr = dev.bgp?.neighbors?.[addr];
            if (nbr?.remoteAs === '65001') done++;
            if (nbr?.updateSource)          done++;
            if (nbr?.afL2vpnEvpn)           done++;
          }
        }
        return { done, total };
      },
    },
    {
      id: 'nve',
      title: '6. Configure NVE Interface (Leaves)',
      desc: 'Enable VXLAN overlay on LEAF-1 and LEAF-2. Enable nv overlay evpn globally.',
      hint: 'On each leaf:\n  nv overlay evpn\n  interface nve1\n    source-interface loopback1\n    host-reachability protocol bgp\n    no shutdown',
      check() {
        const leaves = Object.entries(FABRIC.devices).filter(([, d]) => d.type === 'leaf');
        return leaves.every(([name]) => {
          const dev = STATE.devices[name];
          if (!dev.nvOverlayEvpn) return false;
          if (!dev.nve) return false;
          if (dev.nve.shutdown) return false;
          if (dev.nve.sourceIntf !== 'loopback1') return false;
          if (dev.nve.hostReachability !== 'bgp') return false;
          return true;
        });
      },
      progress() {
        const leaves = Object.entries(FABRIC.devices).filter(([, d]) => d.type === 'leaf');
        let done = 0, total = 0;
        for (const [name] of leaves) {
          const dev = STATE.devices[name];
          total += 4;
          if (dev.nvOverlayEvpn) done++;
          if (dev.nve) done++;
          if (dev.nve && !dev.nve.shutdown) done++;
          if (dev.nve?.sourceIntf === 'loopback1') done++;
        }
        return { done, total };
      },
    },
    {
      id: 'vxlan',
      title: '7. Configure VLANs and VNIs',
      desc: 'Create VLANs 100, 200, and 900 with VN-segments. Add VNI members to NVE on leaves.',
      hint: 'On each leaf:\n  vlan 100\n    vn-segment 10100\n  vlan 200\n    vn-segment 10200\n  vlan 900\n    vn-segment 50000\n  vrf context PROD\n    vni 50000\n    rd auto\n    address-family ipv4 unicast\n      route-target both auto evpn\n  interface nve1\n    member vni 10100\n      mcast-group 239.1.1.1\n    member vni 10200\n      mcast-group 239.1.1.2\n    member vni 50000\n      associate-vrf',
      check() {
        const leaves = Object.entries(FABRIC.devices).filter(([, d]) => d.type === 'leaf');
        return leaves.every(([name]) => {
          const dev = STATE.devices[name];
          // VLANs with VN segments
          if (dev.vlans[100]?.vnSegment !== 10100) return false;
          if (dev.vlans[200]?.vnSegment !== 10200) return false;
          if (dev.vlans[900]?.vnSegment !== 50000) return false;
          // NVE members
          if (!dev.nve?.members[10100]) return false;
          if (!dev.nve?.members[10200]) return false;
          if (!dev.nve?.members[50000]?.associateVrf) return false;
          return true;
        });
      },
      progress() {
        const leaves = Object.entries(FABRIC.devices).filter(([, d]) => d.type === 'leaf');
        let done = 0, total = 0;
        for (const [name] of leaves) {
          const dev = STATE.devices[name];
          total += 6;
          if (dev.vlans[100]?.vnSegment === 10100) done++;
          if (dev.vlans[200]?.vnSegment === 10200) done++;
          if (dev.vlans[900]?.vnSegment === 50000) done++;
          if (dev.nve?.members[10100]) done++;
          if (dev.nve?.members[10200]) done++;
          if (dev.nve?.members[50000]?.associateVrf) done++;
        }
        return { done, total };
      },
    },
  ],

  completedIds: new Set(),

  recheck() {
    let changed = false;
    for (const obj of this.list) {
      const wasComplete = this.completedIds.has(obj.id);
      const isComplete  = obj.check();
      if (isComplete && !wasComplete) {
        this.completedIds.add(obj.id);
        changed = true;
        this._onComplete(obj);
      } else if (!isComplete && wasComplete) {
        this.completedIds.delete(obj.id);
        changed = true;
      }
    }
    if (changed) renderObjectives();
    if (this.completedIds.size === this.list.length) this._onAllComplete();
  },

  _onComplete(obj) {
    appendTerminalLine(`\n✓ Objective complete: ${obj.title}\n`, 'success');
  },

  _onAllComplete() {
    appendTerminalLine('\n🎉  CONGRATULATIONS! You have built a complete VXLAN fabric!\n', 'success');
  },
};
