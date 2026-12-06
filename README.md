# CIRVEX
### A Unified Web-Based Platform for Circuit Design, Virtual Breadboard Prototyping, and Simulation

**CIRVEX** is a browser-based Electronic Design Automation (EDA) platform that brings circuit schematic design, virtual breadboard prototyping, and circuit simulation together in one workspace.

It is designed to make introductory electronic circuit design and experimentation more accessible through an interactive web interface.

**Live Application:** https://cirvex.ai.studio  
**Source Code:** https://github.com/pratham28raikar-ship-it/CIRVEX-

---

## Features

- **Schematic Capture:** Create and edit electronic circuits using an interactive schematic editor.
- **Virtual Breadboard:** Build circuits on a virtual breadboard and work with component connections.
- **Circuit Simulation:** Perform DC operating-point (`.op`), transient (`.tran`), and AC (`.ac`) analyses for supported components and configurations.
- **Virtual Instruments:** Use a digital multimeter and oscilloscope interface to observe circuit measurements and waveforms.
- **Component Library:** Work with a collection of electronic components for introductory circuit design.
- **Reference Circuits:** Explore built-in example circuits for learning and experimentation.
- **Project Management:** Save, rename, duplicate, import, and export circuit projects.
- **Netlist Generation:** Generate SPICE-style netlists from circuit projects.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express |
| Simulation Engine | Custom Modified Nodal Analysis (MNA)-based engine |
| Numerical Methods | Gaussian elimination with partial pivoting, Newton–Raphson, and Backward Euler methods |
| Local Project Storage | IndexedDB |

## System Architecture

CIRVEX follows a client-server architecture.

- **Client:** Provides the user interface, schematic editor, virtual breadboard, component interactions, and simulation result visualisation.
- **Server:** Handles simulation and netlist-generation requests through REST API endpoints.
- **Simulation Engine:** Processes supported circuit configurations and returns calculated electrical quantities and analysis results.

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/pratham28raikar-ship-it/CIRVEX-.git
```

Navigate to the project directory:

```bash
cd CIRVEX-
```

Install the dependencies:

```bash
npm install
```

### Run in Development Mode

```bash
npm run dev
```

The application server starts on port `3000` by default.

Open:

```text
http://localhost:3000
```

### Build the Project

```bash
npm run build
```

### Run the Production Server

After building the project:

```bash
npm start
```

The production server serves the built frontend and the backend API.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Checks server availability |
| POST | `/api/netlist` | Generates a circuit netlist |
| POST | `/api/simulate` | Executes a circuit simulation |

## Research and Validation Documentation

- [Simulator validation coverage](docs/VALIDATION.md) — automated checks, solver details and validation evidence.
- [Recent virtual-laboratory literature](docs/LITERATURE_REVIEW_SOURCES.md) — candidate peer-reviewed sources for the related-work section.

## Project Status

CIRVEX is an ongoing software project. Its simulation capabilities are intended primarily for introductory and educational circuit-design activities. Component models and supported analyses have limitations, and results should be interpreted within those limitations.

## Citing CIRVEX

Citation metadata is provided in [CITATION.cff](CITATION.cff). The archived software release is publicly available on Figshare.

**Software archive (Figshare):** [https://doi.org/10.6084/m9.figshare.35234164](https://doi.org/10.6084/m9.figshare.35234164)  
**Source code (GitHub):** https://github.com/pratham28raikar-ship-it/CIRVEX-

Please cite the Figshare DOI when referring to the archived software record. The GitHub repository is the development source; the Figshare record identifies the archived software deposit.

For current validation scope and limitations, see [docs/VALIDATION.md](docs/VALIDATION.md).

## License

CIRVEX is released under the [MIT License](LICENSE). Copyright (c) 2026 Pratham Raikar.

## Author

**Pratham Raikar**  
Department of Electrical and Electronics Engineering  
Jain (Deemed-to-be University), Bengaluru, India
