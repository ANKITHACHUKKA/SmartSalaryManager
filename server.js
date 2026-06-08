const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const session = require("express-session");
require("dotenv").config();

const db = require("./db/db");

const app = express();

/* ================= MIDDLEWARE ================= */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));

app.use(session({
    secret: "smart_finance_secret",
    resave: false,
    saveUninitialized: false
}));

/* ================= AUTH CHECK ================= */
function isLoggedIn(req, res, next) {
    if (!req.session.user) return res.redirect("/");
    next();
}

/* ================= PAGES ================= */
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "login.html"));
});

app.get("/register", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "register.html"));
});

app.get("/dashboard", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "dashboard.html"));
});

app.get("/salary", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "salary.html"));
});

app.get("/expenses", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "expenses.html"));
});

app.get("/goals", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "goals.html"));
});

app.get("/family", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "family.html"));
});

app.get("/student", isLoggedIn, (req, res) => {
    res.sendFile(path.join(__dirname, "views", "student.html"));
});

/* ================= NAVBAR ================= */
app.get("/navbar.html", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "navbar.html"));
});

/* ================= LOGOUT ================= */
app.get("/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/");
});

/* ================= REGISTER ================= */
app.post("/register", async (req, res) => {

    const { name, email, password } = req.body;

    const hash = await bcrypt.hash(password, 10);

    db.query(
        "INSERT INTO users(name,email,password) VALUES(?,?,?)",
        [name, email, hash],
        (err) => {
            if (err) return res.send("Register Error");
            res.redirect("/");
        }
    );
});

/* ================= LOGIN ================= */
app.post("/login", (req, res) => {

    const { email, password } = req.body;

    db.query(
        "SELECT * FROM users WHERE email=?",
        [email],
        async (err, result) => {

            if (err || result.length === 0)
                return res.send("Invalid login");

            const user = result[0];

            const match = await bcrypt.compare(password, user.password);

            if (!match) return res.send("Wrong password");

            req.session.user = user.user_id;

            res.redirect("/dashboard");
        }
    );
});

/* ================= DASHBOARD DATA ================= */
app.get("/dashboard/data", isLoggedIn, (req, res) => {

    const user_id = req.session.user;

    const salarySql = `
        SELECT salary_amount 
        FROM salaries 
        WHERE user_id=? 
        ORDER BY salary_id DESC 
        LIMIT 1
    `;

    const expenseSql = `
        SELECT SUM(amount) AS total 
        FROM expenses 
        WHERE user_id=?
    `;

    db.query(salarySql, [user_id], (e1, s) => {

        db.query(expenseSql, [user_id], (e2, e) => {

            const salary = s[0]?.salary_amount || 0;
            const expenses = e[0]?.total || 0;

            res.json({
                salary,
                expenses,
                balance: salary - expenses
            });
        });
    });
});

/* ================= SALARY ================= */
app.post("/salary", isLoggedIn, (req, res) => {

    const user_id = req.session.user;
    const { salary_amount, salary_month } = req.body;

    db.query(
        "INSERT INTO salaries(user_id,salary_amount,salary_month) VALUES(?,?,?)",
        [user_id, salary_amount, salary_month],
        (err) => {
            if (err) return res.send("Salary Error");
            res.send("Salary Saved");
        }
    );
});

/* ================= EXPENSE ================= */
app.post("/expense", isLoggedIn, (req, res) => {

    const user_id = req.session.user;
    const { expense_name, amount, category, type } = req.body;

    db.query(
        "INSERT INTO expenses(user_id,expense_name,amount,category,type) VALUES(?,?,?,?,?)",
        [user_id, expense_name, amount, category, type || "general"],
        (err) => {
            if (err) return res.send("Expense Error");
            res.send("Expense Added");
        }
    );
});

/* ================= BUDGET ================= */
app.get("/budget", isLoggedIn, (req, res) => {

    db.query(
        "SELECT * FROM budgets WHERE user_id=?",
        [req.session.user],
        (err, result) => {
            res.json(result);
        }
    );
});

/* ================= GOALS ================= */
app.get("/goals", isLoggedIn, (req, res) => {

    db.query(
        "SELECT * FROM goals WHERE user_id=?",
        [req.session.user],
        (err, result) => {
            res.json(result);
        }
    );
});

/* ================= CATEGORY EXPENSE ================= */
app.get("/expense/category", isLoggedIn, (req, res) => {

    db.query(
        "SELECT category, SUM(amount) AS total FROM expenses WHERE user_id=? GROUP BY category",
        [req.session.user],
        (err, result) => {
            res.json(result);
        }
    );
});

/* ================= FAMILY MODULE ================= */
app.post("/family/add", isLoggedIn, (req, res) => {

    const { members_count, total_income } = req.body;

    const per_member = total_income / members_count;

    db.query(
        "INSERT INTO family_budget(user_id,members_count,total_income,per_member_share) VALUES(?,?,?,?)",
        [req.session.user, members_count, total_income, per_member],
        (err) => {
            if (err) return res.send("Family Error");

            res.json({
                members_count,
                total_income,
                per_member
            });
        }
    );
});

/* ================= STUDENT MODULE ================= */
app.post("/student/pocket", isLoggedIn, (req, res) => {

    const { pocket_money } = req.body;

    const savings = pocket_money * 0.3;
    const food = pocket_money * 0.3;
    const travel = pocket_money * 0.2;
    const entertainment = pocket_money * 0.1;

    db.query(
        "INSERT INTO student_budget(user_id,pocket_money,savings,food,travel,entertainment) VALUES(?,?,?,?,?,?)",
        [req.session.user, pocket_money, savings, food, travel, entertainment],
        (err) => {
            if (err) return res.send("Student Error");

            res.json({
                pocket_money,
                savings,
                food,
                travel,
                entertainment
            });
        }
    );
});

/* ================= SERVER START ================= */
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("Server running on port " + PORT);
});