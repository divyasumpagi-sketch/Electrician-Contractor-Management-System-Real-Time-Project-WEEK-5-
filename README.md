# ⚡ Electrician Contractor Management System

A full-stack web application designed to manage electrician services efficiently. This system helps admins assign jobs, track progress, and allows electricians to update task statuses in real time.

---

## 📌 Project Overview

The **Electrician Contractor Management System** is built to simulate a real-world service platform where:

* Admins manage tasks and users
* Electricians handle assigned jobs
* The system tracks job status and performance

This project was developed as part of a real-time industry-oriented assignment.

---

## 🚀 Features

### 🔐 Role-Based Access Control

* Admin:

  * Manage users and tasks
  * View dashboard insights
* Electrician:

  * View assigned tasks
  * Update task status

---
---
## 🆕 Newly Added Features

* **Role-Based Access:** Admin & Electrician roles with secure access
* **Advanced Dashboard:** Task stats with charts (completed/pending)
* **API Optimization:** Clean structure with proper error handling
* **Security:** JWT authentication, password hashing, input validation
* **File Upload:** Upload job images and reports
* **Deployment Ready:** Configured for hosting (Vercel/Render)
* **Code Cleanup:** Structured folders and removed unused code
* **UI Improvements:** Better design, navigation, and user experience

--- 
### 📊 Advanced Dashboard

* Total tasks overview
* Completed vs Pending jobs
* Visual charts for insights

---

### 🔧 Task Management

* Create and assign jobs
* Track job progress
* Update task status

---

### 📁 File Upload

* Upload job-related images
* Upload reports
* Store file references in database

---

### 🔒 Security Features

* Password hashing (bcrypt)
* JWT Authentication
* Input validation
* Protected routes

---

### ⚡ API Optimization

* Clean REST API structure
* Proper error handling
* Efficient data handling

---

### 🎨 UI/UX Enhancements

* Responsive design
* Clean navigation
* User-friendly interface
* Error & success messages

---
The database is created and seeded with demo data automatically on first run.

---

## 🔐 Demo Accounts

| Role        | Email                    | Password  |
|-------------|--------------------------|-----------|
| Admin       | admin@gmail.com          | admin123  |
| Electrician | electrician@gmail.com    | elec123   |
| Client/User | user1@gmail.com          | user123   |

---

## 🛠️ Tech Stack

### Frontend

* React.js
* Tailwind CSS / CSS

### Backend

* Node.js
* Express.js

### Database

* MongoDB / MySQL (based on your setup)

### Other Tools

* JWT (Authentication)
* Multer (File Upload)
* Bcrypt (Password Hashing)

---

## 📂 Project Structure

```
project/
│
├── frontend/
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│
├── uploads/
├── .env
├── package.json
└── README.md
```

---



## ⚙️ Installation & Setup

### 1️⃣ Clone the repository

```
git clone https://github.com/divyasumpagi-sketch/Electrician-Contractor-Management-System-Real-Time-Project-WEEK-5-.git
```

### 2️⃣ Install dependencies

```
cd backend
npm install

cd ../frontend
npm install
```

### 3️⃣ Setup environment variables

Create a `.env` file in backend:

```
PORT=5000
DB_URL=your_database_url
JWT_SECRET=your_secret_key
```

---

### 4️⃣ Run the project

#### Backend

```
npm start
```

#### Frontend

```
npm start
```

---

## 🌐 Deployment (Optional)

* Frontend: Vercel / Netlify
* Backend: Render / Railway

---

## 📸 Screenshots / Demo

(Add screenshots here)

---

## 🎯 Learning Outcomes

* Real-world full-stack development
* API design and optimization
* Authentication & security
* Role-based access systems
* File handling and deployment

---

## 📌 Future Enhancements

* Real-time notifications
* Payment integration
* GPS-based service tracking
* Mobile app support

---

## 👨‍💻 Author

**Divya**

---

## 📄 License

This project is for educational purposes.
