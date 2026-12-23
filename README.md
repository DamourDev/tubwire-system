# TUBWIRE System

**Community-Driven Civic Engagement Platform**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19%2B-blue.svg)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.x-06b6d4.svg)](https://tailwindcss.com/)

TUBWIRE is a comprehensive civic engagement platform that empowers communities through transparent issue reporting, efficient municipal governance, and real-time citizen-leader communication. Built with modern web technologies and designed for scalability across all administrative levels.

## 🌟 Key Features

### For Citizens
- **Issue Reporting**: Submit community issues with precise geolocation and multimedia evidence
- **Real-time Tracking**: Monitor progress of submitted issues through completion
- **Interactive Map**: Visualize community issues and their resolution status
- **Mobile-First Design**: Responsive interface optimized for all devices

### For Leaders (Cell, Sector, District, Province)
- **Administrative Dashboard**: Comprehensive overview of jurisdiction-specific issues
- **Issue Management**: Assign, delegate, and track issue resolution progress
- **Escalation System**: Seamlessly escalate complex issues to higher administrative levels
- **Communication Tools**: Direct communication with citizens and other leaders

### For System Administrators
- **User Management**: Create and manage leader accounts across all administrative levels
- **System Analytics**: Monitor platform usage and resolution metrics
- **Geographic Management**: Manage Rwanda's complete administrative hierarchy
- **Security Controls**: Role-based access control and audit trails

## 🏗️ System Architecture

TUBWIRE follows a modern full-stack architecture with clear separation of concerns:

```
Frontend (React + Vite + Tailwind)
├── Public Landing & Authentication
├── Citizen Dashboard & Issue Reporting
├── Leader Management Interface
├── Admin Control Panel
└── Real-time Notifications

Backend (Node.js + Express + ES Modules)
├── RESTful API Layer
├── Authentication & Authorization (JWT)
├── Geographic Data Management
├── File Upload & Processing
├── Real-time Communication (Socket.io)
└── Data Validation & Security

Database Layer
├── MongoDB with Mongoose ODM
├── Geographic Hierarchy Storage
├── Issue Tracking & Status Management
├── User Roles & Permissions
└── Media File References
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18.x or higher
- **npm** or **yarn** package manager
- **MongoDB** 6.x or higher
- **Git** for version control

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-org/tubwire-system.git
   cd tubwire-system
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Configure your environment variables
   npm run dev
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. **Access the Application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000

### Environment Configuration

#### Backend (.env)
```bash
# Database
MONGODB_URI=mongodb://localhost:27017/tubwire
DB_NAME=tubwire

# Authentication
JWT_SECRET=your_super_secure_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# Server
PORT=5000
NODE_ENV=development

# File Upload
MAX_FILE_SIZE=25MB
UPLOAD_PATH=./uploads

# Geographic Data
RWANDA_GEO_DATA_PATH=./data/rwanda-geographic.json
```

#### Frontend
The frontend automatically connects to the backend at `http://localhost:5000` during development.

## 📁 Project Structure

```
tubwire-system/
├── backend/                    # Node.js Backend
│   ├── controllers/           # Route controllers
│   ├── middleware/            # Custom middleware
│   ├── models/                # Database models
│   ├── routes/                # API routes
│   ├── utils/                 # Utility functions
│   ├── data/                  # Geographic data
│   └── server.js              # Entry point
├── frontend/                   # React Frontend
│   ├── src/
│   │   ├── components/        # Reusable components
│   │   ├── pages/             # Page components
│   │   ├── context/           # React contexts
│   │   ├── services/          # API services
│   │   └── utils/             # Utility functions
│   ├── public/                # Static assets
│   └── index.html             # HTML template
├── docs/                       # Documentation
├── .gitignore                  # Git ignore rules
└── README.md                   # This file
```

## 🔑 API Endpoints

### Authentication
```bash
POST   /api/auth/register      # User registration
POST   /api/auth/login         # User login
POST   /api/auth/refresh       # Token refresh
POST   /api/auth/logout        # User logout
```

### Issues Management
```bash
GET    /api/issues             # List issues
POST   /api/issues             # Create issue
GET    /api/issues/:id         # Get issue details
PUT    /api/issues/:id         # Update issue
DELETE /api/issues/:id         # Delete issue
```

### Geographic Data
```bash
GET    /api/locations/provinces           # Get all provinces
GET    /api/locations/districts/:province # Get districts by province
GET    /api/locations/sectors/:district   # Get sectors by district
GET    /api/locations/cells/:sector       # Get cells by sector
GET    /api/locations/villages/:cell      # Get villages by cell
```

### Administrative
```bash
POST   /api/auth/admin/create-leader      # Create leader account
GET    /api/admin/users                   # List users
PUT    /api/admin/users/:id               # Update user
DELETE /api/admin/users/:id               # Delete user
```

## 🛡️ Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-Based Access Control**: Citizens, Leaders, and Admin permissions
- **Input Validation**: Comprehensive data validation and sanitization
- **File Upload Security**: File type and size validation
- **Geographic Authorization**: Location-based access control for leaders
- **HTTPS Ready**: SSL/TLS configuration support

## 🌍 Geographic Data

TUBWIRE includes Rwanda's complete administrative hierarchy:
- **5 Provinces**: Kigali City, Northern, Southern, Eastern, Western
- **30 Districts**: Complete district coverage
- **416 Sectors**: All administrative sectors
- **2,148 Cells**: Comprehensive cell-level data
- **14,837 Villages**: Complete village-level granularity

## 🎨 Design System

The frontend uses a carefully crafted design system based on Material Design 3 principles:

### Color Palette (60-30-10 Rule)
- **Primary (60%)**: Emerald green family for main interface elements
- **Secondary (30%)**: Warm amber tones for calls-to-action
- **Accent (10%)**: Subtle blues for highlights and status indicators

### Typography
- **Display & Headlines**: Plus Jakarta Sans (600-700 weights)
- **Body & Labels**: Inter (400-600 weights)
- **System Icons**: Material Symbols Outlined

### Component Library
- Form inputs with consistent styling
- Status badges with semantic colors
- Navigation components with role-aware layouts
- Mobile-responsive grid system

## 🔧 Development

### Code Style
- **Backend**: ES Modules, async/await patterns, comprehensive error handling
- **Frontend**: Modern React with Hooks, custom hooks for business logic
- **Styling**: Tailwind CSS with custom design tokens
- **File Organization**: Feature-based folder structure

### Testing Strategy
```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test

# E2E tests
npm run test:e2e
```

### Building for Production
```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
npm run preview
```

## 📊 Monitoring & Analytics

### System Metrics
- Issue submission and resolution rates
- User engagement analytics
- Administrative efficiency tracking
- Geographic distribution insights

### Performance Monitoring
- API response times
- Frontend bundle optimization
- Database query performance
- Real-time connection health

## 🤝 Contributing

We welcome contributions to TUBWIRE! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Development Process
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Standards
- Follow ESLint configuration for JavaScript
- Use Prettier for code formatting
- Write descriptive commit messages
- Include tests for new features
- Update documentation as needed

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Rwanda Government**: For administrative hierarchy data
- **Material Design Team**: For design system inspiration  
- **Open Source Community**: For the excellent tools and libraries used

## 📞 Support

For technical support or questions about TUBWIRE:
- **Documentation**: [docs.tubwire.rw](https://docs.tubwire.rw)
- **Issues**: [GitHub Issues](https://github.com/your-org/tubwire-system/issues)
- **Email**: support@tubwire.rw

---

**Built with ❤️ for Rwanda's communities**