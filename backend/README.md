# TUBWIRE Backend - Phase 1 & 2 Implementation

## 📋 Overview

This is the backend implementation for **TUBWIRE**, a local community issue reporting system for Rwanda. The system allows citizens to report issues and enables a hierarchical chain of leaders (from Cell to Country level) to manage and resolve them.

## ✅ Completed Phases

### Phase 1: Local Setup & Geographic Engine
- ✅ Environment configuration with local MongoDB
- ✅ Database connection setup
- ✅ In-memory location loader for instant geographic queries
- ✅ Static file serving for media uploads
- ✅ Hierarchical location code generator

### Phase 2: Data Modeling & Provisioning
- ✅ User model with role-based hierarchy
- ✅ Issue model with timeline tracking
- ✅ Admin seeder for initial user
- ✅ Authentication system with JWT
- ✅ Admin endpoints for creating leaders

## 🗂️ Project Structure

```
backend/
├── config/
│   └── db.js                    # MongoDB connection configuration
├── controllers/
│   └── authController.js        # Authentication logic
├── data/
│   ├── data.json                # Raw geographic data (input)
│   └── rwanda_hierarchy.json    # Processed data with codes (generated)
├── middleware/
│   └── authMiddleware.js        # JWT verification & role authorization
├── models/
│   ├── User.js                  # User schema with auto password hashing
│   └── Issue.js                 # Issue schema with notes timeline
├── routes/
│   └── authRoutes.js            # Authentication endpoints
├── utils/
│   ├── codeGenerator.js         # Geographic code generator utility
│   ├── locationLoader.js        # In-memory location cache
│   └── seeder.js                # Database seeding utility
├── uploads/                     # Local media storage (auto-created)
├── .env                         # Environment variables
├── server.js                    # Main server file
└── package.json                 # Dependencies & scripts
```

## 🚀 Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (installed and running locally)
- Git

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Environment
The `.env` file has been created with default values:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/tubwire
JWT_SECRET=local_dev_secret_key_123456
EMAIL_HOST=smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USER=your_smtp_username
EMAIL_PASS=your_smtp_password
```

⚠️ **Important**: Update `EMAIL_USER` and `EMAIL_PASS` with your Mailtrap credentials.

### Step 3: Start MongoDB
Make sure MongoDB is running on your local machine:
```bash
# Windows (if MongoDB is installed as a service)
net start MongoDB

# Or check if it's already running
mongosh
```

### Step 4: Generate Geographic Codes
The geographic hierarchy has already been generated. If you need to regenerate it:
```bash
npm run generate-codes
```

This reads `data/data.json` and creates `data/rwanda_hierarchy.json` with hierarchical codes:
- Province: "01"
- District: "01-01"
- Sector: "01-01-01"
- Cell: "01-01-01-01"
- Village: "01-01-01-01-01"

**Statistics**:
- 5 Provinces
- 30 Districts
- 416 Sectors
- 2,149 Cells
- 14,837 Villages
- **Total: 17,437 locations**

### Step 5: Seed Admin User
```bash
npm run seed
```

This creates the master Admin user:
- **Email**: admin@tubwire.rw
- **Password**: Admin@2024
- **Role**: Admin

⚠️ **Security**: Change the default password after first login!

### Step 6: Start the Server
```bash
npm start
```

Or for development with auto-restart:
```bash
npm run dev
```

The server will:
1. ✅ Connect to MongoDB
2. ✅ Load 17,437 locations into memory
3. ✅ Start on http://localhost:5000

## 📡 API Endpoints

### Public Endpoints

#### Register Citizen
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "citizen@example.com",
  "password": "password123",
  "fullName": "John Doe",
  "phoneNumber": "+250788123456"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@tubwire.rw",
  "password": "Admin@2024"
}
```

### Admin Endpoints

#### Create Leader (Country/Province/District/Sector/Cell)
```http
POST /api/auth/admin/create-leader
Content-Type: application/json

{
  "email": "country.leader@tubwire.rw",
  "password": "SecurePass123",
  "fullName": "Country Leader Name",
  "phoneNumber": "+250788111111",
  "role": "Country Leader",
  "assignedLocationId": null,
  "adminId": "ADMIN_USER_ID"
}
```

**Example: Create Province Leader**
```json
{
  "email": "kigali.leader@tubwire.rw",
  "password": "SecurePass123",
  "fullName": "Kigali Province Leader",
  "phoneNumber": "+250788222222",
  "role": "Province Leader",
  "assignedLocationId": "01",
  "adminId": "ADMIN_USER_ID"
}
```

### Protected Endpoints

#### Get User Profile
```http
GET /api/auth/profile
Authorization: Bearer <JWT_TOKEN>
```

### Health Check
```http
GET /api/health
```

## 👥 User Roles & Hierarchy

1. **Admin** (Root)
   - assignedLocationId: `null`
   - supervisorId: `null`
   - Can create all leaders

2. **Country Leader**
   - assignedLocationId: `null`
   - supervisorId: Admin's ID
   - National scope

3. **Province Leader** (5 total)
   - assignedLocationId: Province code (e.g., "01")
   - supervisorId: Admin's ID
   - Province codes: "01", "02", "03", "04", "05"

4. **District Leader**
   - assignedLocationId: District code (e.g., "01-01")
   - supervisorId: Province Leader's ID

5. **Sector Leader**
   - assignedLocationId: Sector code (e.g., "01-01-01")
   - supervisorId: District Leader's ID

6. **Cell Leader**
   - assignedLocationId: Cell code (e.g., "01-01-01-01")
   - supervisorId: Sector Leader's ID

7. **Citizen**
   - assignedLocationId: `null`
   - supervisorId: `null`
   - Can report issues

## 🗄️ Database Schemas

### User Schema
```javascript
{
  email: String (unique, required),
  password: String (auto-hashed, required),
  fullName: String (required),
  phoneNumber: String (unique, required),
  role: Enum ['Citizen', 'Admin', 'Country Leader', ...],
  assignedLocationId: String (location code),
  supervisorId: ObjectId (ref: User),
  timestamps: true
}
```

### Issue Schema
```javascript
{
  title: String (required),
  description: String (required),
  category: Enum ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'],
  targetJurisdictionLevel: String (location code, required),
  locationPath: [String] (array of codes from Province to Village),
  status: Enum ['Pending', 'In Progress', 'Reported to Higher Level', 'Solved'],
  notes: [{
    authorName: String,
    authorRole: String,
    textNote: String,
    timestamp: Date
  }],
  mediaUrl: String (local file path),
  mediaType: Enum ['image', 'video'],
  citizenId: ObjectId (ref: User, required),
  timestamps: true
}
```

## 🔧 Location Loader Functions

The location loader provides in-memory access to geographic data:

```javascript
const {
  getAllLocations,          // Get all 17,437 locations
  getLocationByCode,        // Find by code: "01-01-01"
  getLocationsByLevel,      // Filter by level: "Province"
  getChildLocations,        // Get children of a parent code
  getLocationPath,          // Get full path array for a code
  searchLocationsByName     // Search by name (case-insensitive)
} = require('./utils/locationLoader');
```

## 📦 NPM Scripts

```bash
npm start              # Start production server
npm run dev            # Start with nodemon (auto-restart)
npm run generate-codes # Generate geographic hierarchy codes
npm run seed           # Seed Admin user
```

## 🔐 Security Features

- ✅ Password hashing with bcryptjs (10 salt rounds)
- ✅ JWT authentication with 30-day expiration
- ✅ Role-based authorization middleware
- ✅ Input validation on all endpoints
- ✅ Unique constraints on email and phone number
- ✅ Password never returned in API responses

## 📝 Initial Setup Workflow

1. **Run Code Generator** ✅ (Already completed - 17,437 locations processed)
2. **Seed Admin User**
   ```bash
   npm run seed
   ```

3. **Login as Admin**
   ```http
   POST /api/auth/login
   {
     "email": "admin@tubwire.rw",
     "password": "Admin@2024"
   }
   ```

4. **Create Country Leader**
   ```http
   POST /api/auth/admin/create-leader
   {
     "email": "country@tubwire.rw",
     "password": "Leader@2024",
     "fullName": "Country Leader",
     "phoneNumber": "+250788111111",
     "role": "Country Leader",
     "assignedLocationId": null,
     "adminId": "<ADMIN_ID_FROM_LOGIN>"
   }
   ```

5. **Create 5 Province Leaders** (Repeat for each province)
   - Province codes: "01", "02", "03", "04", "05"
   - Each with supervisorId = Admin's ID

## 🎯 Next Steps (Future Phases)

- [ ] Phase 3: Issue reporting and management endpoints
- [ ] Phase 4: Leader dashboard and issue assignment
- [ ] Phase 5: Email notifications
- [ ] Phase 6: Media upload with Multer
- [ ] Phase 7: Issue escalation logic
- [ ] Phase 8: Analytics and reporting

## 🐛 Troubleshooting

### MongoDB Connection Failed
- Ensure MongoDB is running: `net start MongoDB`
- Check MONGO_URI in `.env` file
- Verify MongoDB is accessible at `mongodb://127.0.0.1:27017`

### Location Data Not Found
- Run code generator: `npm run generate-codes`
- Verify `data/rwanda_hierarchy.json` exists

### Admin User Already Exists
- This is normal if you've run the seeder before
- Use existing admin credentials to login

### Port Already in Use
- Change PORT in `.env` file
- Or stop the process using port 5000

## 📞 Support

For issues or questions, refer to the system documentation files:
- `tubwire-system-srs-v2.docx` - System Requirements Specification
- `tubwire-development-roadmap.docx` - Development Roadmap

## ✨ Summary

Phase 1 and Phase 2 have been successfully implemented with:
- ✅ Clean, production-ready code
- ✅ Comprehensive error handling
- ✅ Detailed logging and console feedback
- ✅ Modular architecture
- ✅ Well-documented codebase
- ✅ Security best practices
- ✅ 17,437 geographic locations loaded into memory
- ✅ Complete authentication system
- ✅ User hierarchy foundation

The system is ready for Phase 3 implementation! 🚀
