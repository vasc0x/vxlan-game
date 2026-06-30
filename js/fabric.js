// Static topology definition — the "correct" target configuration the player must build
const FABRIC = {
  global: {
    asn: '65001',
    ospfProcess: 'UNDERLAY',
    ospfArea: '0.0.0.0',
    pimRp: '10.0.0.1',
    anycastGwMac: '0001.0001.0001',
  },

  devices: {
    'SPINE-1': {
      type: 'spine',
      loopback0: '10.0.0.1/32',
      loopback1: '10.1.0.1/32',
      links: [
        { intf: 'Ethernet1/1', ip: '10.10.1.0/31', peer: 'LEAF-1', peerIntf: 'Ethernet1/1' },
        { intf: 'Ethernet1/2', ip: '10.10.1.2/31', peer: 'LEAF-2', peerIntf: 'Ethernet1/1' },
      ],
      bgpNeighbors: ['10.0.0.3', '10.0.0.4'],
      isRouteReflector: true,
    },
    'SPINE-2': {
      type: 'spine',
      loopback0: '10.0.0.2/32',
      loopback1: '10.1.0.2/32',
      links: [
        { intf: 'Ethernet1/1', ip: '10.10.1.4/31', peer: 'LEAF-1', peerIntf: 'Ethernet1/2' },
        { intf: 'Ethernet1/2', ip: '10.10.1.6/31', peer: 'LEAF-2', peerIntf: 'Ethernet1/2' },
      ],
      bgpNeighbors: ['10.0.0.3', '10.0.0.4'],
      isRouteReflector: true,
    },
    'LEAF-1': {
      type: 'leaf',
      loopback0: '10.0.0.3/32',
      loopback1: '10.1.0.3/32',
      links: [
        { intf: 'Ethernet1/1', ip: '10.10.1.1/31', peer: 'SPINE-1', peerIntf: 'Ethernet1/1' },
        { intf: 'Ethernet1/2', ip: '10.10.1.5/31', peer: 'SPINE-2', peerIntf: 'Ethernet1/1' },
      ],
      bgpNeighbors: ['10.0.0.1', '10.0.0.2'],
      isRouteReflector: false,
      accessPorts: ['Ethernet1/3', 'Ethernet1/4'],
    },
    'LEAF-2': {
      type: 'leaf',
      loopback0: '10.0.0.4/32',
      loopback1: '10.1.0.4/32',
      links: [
        { intf: 'Ethernet1/1', ip: '10.10.1.3/31', peer: 'SPINE-1', peerIntf: 'Ethernet1/2' },
        { intf: 'Ethernet1/2', ip: '10.10.1.7/31', peer: 'SPINE-2', peerIntf: 'Ethernet1/2' },
      ],
      bgpNeighbors: ['10.0.0.1', '10.0.0.2'],
      isRouteReflector: false,
      accessPorts: ['Ethernet1/3', 'Ethernet1/4'],
    },
  },

  vlans: {
    100:  { name: 'TENANT_A',   vni: 10100, mcast: '239.1.1.1', vrf: 'PROD', sviIp: '10.100.0.1/24' },
    200:  { name: 'TENANT_B',   vni: 10200, mcast: '239.1.1.2', vrf: 'PROD', sviIp: '10.200.0.1/24' },
    900:  { name: 'L3VNI_PROD', vni: 50000, transit: true,       vrf: 'PROD' },
  },

  vrfs: {
    'PROD': { l3vni: 50000, transitVlan: 900 },
  },

  requiredFeatures: ['ospf', 'bgp', 'pim', 'nv overlay', 'vn-segment-vlan-based', 'interface-vlan'],

  // Convenience: peer IP for a given link IP (/31 math)
  peerIp(ip) {
    const [addr, prefix] = ip.split('/');
    const parts = addr.split('.').map(Number);
    parts[3] ^= 1;
    return parts.join('.') + '/' + prefix;
  },
};
