const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Ankitha1.",
    database: "smart_salary_manager"
});

db.connect((err) => {
    if (err) {
        console.log("DB Connection Error:", err);
    } else {
        console.log("Database Connected Successfully");
    }
});

module.exports = db;