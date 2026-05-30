from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import sqlite3
import os

app = Flask(__name__)
app.secret_key = 'student_planner_secret_key_123'

# Vercel requires write operations to happen strictly inside the '/tmp' directory
DB_FILE = '/tmp/database.db'

# ---------------- STORAGE (In-Memory for Demo) ----------------
tasks_list = []
assignments_list = []
exams = []

# ---------------- DATABASE CONFIGURATION ----------------
def get_db():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Database tables creation function that works seamlessly on Vercel"""
    db = get_db()
    db.execute('''
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT,
            message TEXT,
            submitted_at TEXT DEFAULT (datetime('now', 'localtime'))
        );
    ''')
    db.commit()
    db.close()

# CRUCIAL FOR VERCEL: Automatically initialize the database on bootup outside the __main__ block
if not os.path.exists(DB_FILE):
    init_db()

# ---------------- HOME ----------------
@app.route('/')
def home():
    return render_template('home.html')

# ---------------- LOGIN ----------------
@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        session['username'] = 'Student'
        return redirect(url_for('dashboard'))
    return render_template('login.html')

# ---------------- RECOVER ----------------
@app.route('/recover', methods=['GET', 'POST'])
def recover():
    if request.method == 'POST':
        return redirect(url_for('login'))
    return render_template('recover.html')

# ---------------- DASHBOARD ----------------
@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')

# ---------------- TASKS ----------------
@app.route('/tasks', methods=['GET', 'POST'])
def tasks_page():
    if request.method == 'POST':
        subject = request.form['subject']
        task = request.form['task']
        deadline = request.form['deadline']
        status = request.form['status']

        tasks_list.append({
            'subject': subject,
            'task': task,
            'deadline': deadline,
            'status': status
        })
    return render_template('tasks.html', tasks=tasks_list)

# ---------------- ASSIGNMENTS ----------------
@app.route('/assignments', methods=['GET', 'POST'])
def assignments():
    if request.method == 'POST':
        subject = request.form['subject']
        assignment = request.form['assignment']
        deadline = request.form['deadline']

        assignments_list.append({
            'subject': subject,
            'assignment': assignment,
            'deadline': deadline
        })
    return render_template('assignments.html', assignments=assignments_list)

# ---------------- EXAM SCHEDULE ----------------
@app.route('/exam', methods=['GET', 'POST'])
def exam_schedule():
    if request.method == 'POST':
        subject = request.form['subject']
        date    = request.form['date']
        timing  = request.form['timing']
        alert   = request.form['alert']
        exams.append({
            'subject': subject,
            'date':    date,
            'timing':  timing,
            'alert':   alert
        })
    return render_template('exam.html', exams=exams)

# ---------------- CONTACT MODULE ----------------
@app.route('/contact', methods=['GET', 'POST'])
def contact():
    username = session.get('username', 'Guest')
    
    if request.method == 'POST':
        name = request.form['name']
        email = request.form['email']
        message = request.form['message']
        
        db = get_db()
        db.execute('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)', 
                   (name, email, message))
        db.commit()
        db.close()
        
        return render_template('contact.html', success=True, user=username)

    return render_template('contact.html', success=False, user=username)

# ---------------- ADMIN MODULE ----------------
@app.route('/admin')
def admin_panel():
    db = get_db()
    messages = db.execute('SELECT * FROM contact_messages ORDER BY id DESC').fetchall()
    db.close()
    return render_template('admin.html', messages=messages)

@app.route('/admin/delete/<int:msg_id>', methods=['POST'])
def delete_message(msg_id):
    db = get_db()
    db.execute('DELETE FROM contact_messages WHERE id = ?', (msg_id,))
    db.commit()
    db.close()
    return redirect(url_for('admin_panel'))

# ---------------- PROFILE MODULE (FRONTEND ONLY) ----------------
@app.route('/profile')
def profile():
    return render_template('profile.html')

#-------------------feedback---------------------
@app.route('/feedback')
def feedback():
    return render_template('feedback.html')

#--------------learn-----------------
@app.route('/learn')
def learn_and_earn():
    return render_template('learn.html')

#-----------about-------------
@app.route('/about')
def about_us():
    return render_template('about.html')

# ---------------- LOGOUT ----------------
@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('home'))

# ---------------- RUN LOCAL TESTING ----------------
if __name__ == '__main__':
    app.run(debug=True)