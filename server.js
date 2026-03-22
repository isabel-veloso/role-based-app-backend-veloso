//server.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const PORT = 3000; // Add this line
const SECRET_KEY = 'your-very-secure-secret';

//Enable CORS for frontend (e.g. Live Server on port 5500)
app.use(cors({
    origin: ['http://127.0.0.1:5500' , 'http://localhost:5500']
}));

//Middleware to prase JSON
app.use(express.json());

//In memory "database"
// 1. Define the users first 
let users = [
    { id: 1, username: 'admin@example.com', firstName: 'Admin', lastName: 'User', password: '', role: 'admin' },
    { id: 2, username: 'alice@example.com', firstName: 'Alice', lastName: 'Smith', password: '', role: 'user' }
];

// 2. Add the 'Safety Check' (users[0] && users[0].password) 
// We check for $2a$ to ensure we don't double-hash on server restart
if (users[0].password === '' || !users[0].password.includes('$2a$')) {
    users[0].password = bcrypt.hashSync('Password123!', 10); 
    users[1].password = bcrypt.hashSync('Password123!', 10);
}

//Helper: Hash password (run once to generate hashes)
//console.log(bcrypt.hashSync('admin123' 10)); //Use this to generate real hashes


//AUTH Routes 

//POST / api/register 
app.post('/api/register', async (req, res) => { 
  // 1. Accept firstName and lastName from the frontend
  const { username, password, firstName, lastName, role = 'user' } = req.body; 

  if (!username || !password || !firstName || !lastName) { 
    return res.status(400).json({ error: 'All fields are required' }); 
  } 

  const existing = users.find(u => u.username === username); 
  if (existing) { 
    return res.status(409).json({ error: 'User already exists' }); 
  } 

  const hashedPassword = await bcrypt.hash(password, 10); 
  
  // 2. Save the names into the new user object
  const newUser = { 
    id: users.length + 1, 
    username, 
    firstName, 
    lastName,
    password: hashedPassword, 
    role 
  }; 

  users.push(newUser); 
  res.status(201).json({ message: 'User registered', username, role }); 
});

// POST /api/login 
app.post('/api/login', async (req, res) => { 
  const { username, password } = req.body; 

  const user = users.find(u => u.username === username); 
  if (!user || !await bcrypt.compare(password, user.password)) { 
    return res.status(401).json({ error: 'Invalid credentials' }); 
  } 

  const token = jwt.sign( 
    { id: user.id, username: user.username, role: user.role }, 
    SECRET_KEY, 
    { expiresIn: '1h' } 
  ); 

  // 3. Send back the firstName and lastName directly!
  res.json({ 
    token, 
    user: { 
        username: user.username, 
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName
    } 
  }); 
});

// PROTECTED ROUTE: Get user profile 
app.get('/api/profile', authenticateToken, (req, res) => {
    const fullUser = users.find(u => u.id === req.user.id);
    if (!fullUser) return res.status(404).json({ error: 'User not found' });

    res.json({
        user: {
            username: fullUser.username,
            firstName: fullUser.firstName,
            lastName: fullUser.lastName,
            role: fullUser.role
        }
    });
});

// ROLE-BASED PROTECTED ROUTE: Admin-only 
app.get('/api/admin/dashboard', authenticateToken, authorizeRole('admin'), (req, res) => { 
  res.json({ message: 'Welcome to admin dashboard!', data: 'Secret admin info' }); 
}); 

// PUBLIC ROUTE: Guest content 
app.get('/api/content/guest', (req, res) => { 
  res.json({ message: 'Public content for all visitors' }); 
}); 

// New route to get ALL users for the Admin
app.get('/api/admin/accounts', authenticateToken, authorizeRole('admin'), (req, res) => {
    res.json(users); // Sends the real list from the server
});

// MIDDLEWARE 

// Token authentication 
function authenticateToken(req, res, next) { 
  const authHeader = req.headers['authorization']; 
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN 

  if (!token) { 
    return res.status(401).json({ error: 'Access token required' }); 
  } 

  jwt.verify(token, SECRET_KEY, (err, user) => { 
    if (err) return res.status(403).json({ error: 'Invalid or expired token' }); 
    req.user = user; 
    next(); 
  }); 
} 

// Role authorization 
function authorizeRole(role) { 
  return (req, res, next) => { 
    if (req.user.role !== role) { 
      return res.status(403).json({ error: 'Access denied: insufficient permissions' }); 
    } 
    next(); 
  }; 
} 

// Start server 
app.listen(PORT, () => { 
    console.log(`Backend running on http://localhost:${PORT}`); 
    console.log('Try Logging in with:'); 
    console.log('- Admin: username=admin@example.com, password=Password123!'); 
    console.log('- User: username=alice@example.com, password=Password123!'); 
});