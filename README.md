# 🌐 VXLAN Fabric Learning Game

An interactive web-based game designed to teach Cisco Nexus VXLAN fabric configuration and troubleshooting. Perfect for network engineers learning to design and operate multi-site VXLAN fabrics.

## Features

### 1. 🔧 Troubleshooting Scenarios
Interactive scenarios where you identify and fix broken VXLAN configurations:
- VLAN to VNI mismatch issues
- Missing VTEP configuration
- BGP EVPN route exchange failures
- Multicast configuration problems
- And more...

### 2. 🏗️ Sandbox Environment
Free-form configuration mode where you can:
- Design your own multi-site VXLAN fabric
- Configure VLANs and VNI mappings
- Set up BGP EVPN control plane
- Validate your configuration syntax

### 3. ❓ Knowledge Check Quiz
Test your understanding with 10+ questions covering:
- VXLAN fundamentals
- Multi-site fabric architecture
- BGP EVPN control plane
- Troubleshooting concepts

### 4. 📚 Learning Resources
Study guides and reference material:
- VXLAN fundamentals
- Multi-site architecture design
- BGP EVPN route types
- Best practices and common pitfalls

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. **Navigate to the project directory:**
   ```bash
   cd /home/adan/DEV/vxlan-game
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```

4. **Open in your browser:**
   ```
   http://localhost:3000
   ```

## Project Structure

```
vxlan-game/
├── index.html           # Main HTML file with game UI
├── styles.css           # All styling
├── game-logic.js        # Core game functionality
├── scenarios.js         # Troubleshooting scenarios
├── sandbox.js           # Sandbox configuration mode
├── quiz.js              # Quiz functionality
├── server.js            # Express server
├── package.json         # Node dependencies
└── README.md            # This file
```

## Game Modes Explained

### Troubleshooting Scenarios
Each scenario presents a broken configuration with:
- **Problem Description**: What's wrong
- **Broken Config**: The current misconfiguration
- **Hints**: Clues to help you solve it
- **Solution**: The correct fix

Difficulty levels:
- 🟢 **Easy**: Basic VLAN/VNI issues
- 🟡 **Medium**: VTEP and multicast problems
- 🔴 **Hard**: BGP EVPN complex scenarios

### Sandbox Mode
Configure your own multi-site VXLAN fabric with tabs for:
- **VLAN Mapping**: Map VLANs to VNIs
- **VNI Pool**: Define your VNI allocation
- **BGP EVPN**: Configure the control plane
- **Commands**: Reference troubleshooting commands

### Quiz Mode
Answer questions to test your knowledge:
- 10 progressively harder questions
- Instant feedback with explanations
- Progress tracking
- Navigate with arrow keys or buttons

## VXLAN Concepts Covered

### Basics
- VXLAN encapsulation (UDP port 4789)
- VNI (24-bit identifier)
- VTEP (VXLAN Tunnel Endpoint)
- Spine-leaf fabric architecture

### Multi-Site Architecture
- Inter-site connectivity (DCI links)
- VNI consistency across sites
- Multicast or BGP EVPN for BUM traffic
- Mac learning and replication

### BGP EVPN Control Plane
- Route Type 1 (Ethernet Auto-Discovery)
- Route Type 2 (MAC/IP Advertisement)
- Route Type 3 (Inclusive Multicast)
- Route Type 5 (IP Prefix Route)

## Example Scenarios

### Scenario 1: VLAN to VNI Mismatch
**Problem**: Two sites report loss of connectivity
- Site A: VLAN 100 → VNI 5000
- Site B: VLAN 100 → VNI 5100

**Issue**: VNI inconsistency breaks inter-site traffic

**Solution**: Change Site A to use VNI 5100

### Scenario 2: Missing VTEP Configuration
**Problem**: NVE interface exists but is not active

**Issue**: VTEP not configured with source interface and VNI members

**Solution**: Activate NVE with proper configuration

### Scenario 3: BGP EVPN Route Exchange Failure
**Problem**: MAC addresses not learned across sites

**Issue**: BGP EVPN neighbor not activated in address-family

**Solution**: Add `activate` command in EVPN address family

## Tips for Learning

1. **Start with Easy Scenarios**: Build foundational knowledge
2. **Use the Learning Resources**: Refer to guides between scenarios
3. **Take the Quiz**: Test your understanding
4. **Use the Sandbox**: Experiment with your own configurations
5. **Review Hints**: When stuck, hints guide you to the solution

## Keyboard Shortcuts

- **Arrow Left/Right**: Navigate quiz questions
- **Enter**: Submit quiz answer

## Features Coming Soon

- Scenario scoring and leaderboards
- Interactive network simulation
- More complex BGP EVPN scenarios
- Multi-protocol scenarios (OSPF + VXLAN)
- Performance tuning scenarios
- Real device command simulation

## License

MIT - Feel free to use and modify for learning purposes

## Additional Resources

### Official Cisco Documentation
- [Cisco Nexus 9000 Series NX-OS VXLAN Configuration Guide](https://www.cisco.com/c/en/us/support/switches/nexus-9000-series-switches/products-configuration-guides-list.html)

### Learning Materials
- Cisco Learning Network
- CCNA Data Center (200-155) exam materials
- CCNP Data Center Advanced Routing (300-835)

## Support

For questions or issues:
1. Review the Learning Resources in the game
2. Check official Cisco documentation
3. Consult networking forums and communities

---

**Happy Learning! Master VXLAN fabric configuration! 🚀**
