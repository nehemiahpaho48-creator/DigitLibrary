<?php
$host = 'localhost';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO("mysql:host=$host", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Create database if it doesn't exist
    $pdo->exec("CREATE DATABASE IF NOT EXISTS digital_library CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "Database created or already exists.<br>";
    
    // Switch to the new database
    $pdo->exec("USE digital_library");
    echo "Using digital_library database.<br>";

    // Create Users table
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            full_name VARCHAR(100) NOT NULL,
            role ENUM('member', 'admin') DEFAULT 'member',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    echo "Users table created.<br>";

    // Create Books table
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS books (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            author VARCHAR(255) NOT NULL,
            description TEXT,
            cover_url VARCHAR(255),
            total_copies INT NOT NULL DEFAULT 1,
            available_copies INT NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    echo "Books table created.<br>";

    // Create Borrows table
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS borrows (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            book_id INT NOT NULL,
            borrow_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            return_date TIMESTAMP NULL DEFAULT NULL,
            status ENUM('borrowed', 'returned') DEFAULT 'borrowed',
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
        )
    ");
    echo "Borrows table created.<br>";

    // Seed Data: Users
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM users");
    $stmt->execute();
    if ($stmt->fetchColumn() == 0) {
        $passwordHash = password_hash('password123', PASSWORD_DEFAULT);
        $pdo->exec("INSERT INTO users (username, password, full_name, role) VALUES 
            ('admin', '$passwordHash', 'System Admin', 'admin'),
            ('johndoe', '$passwordHash', 'John Doe', 'member')
        ");
        echo "Users seeded (Username: johndoe, Password: password123).<br>";
    }

    // Seed Data: Books
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM books");
    $stmt->execute();
    if ($stmt->fetchColumn() == 0) {
        $pdo->exec("INSERT INTO books (title, author, description, cover_url, total_copies, available_copies) VALUES 
            ('The Silent Echo', 'Anya Petrova', 'A gripping sci-fi thriller exploring identity in a world where memories can be transferred.', 'https://images.unsplash.com/photo-1614544048536-0d28caf77f41?auto=format&fit=crop&q=80&w=600', 5, 5),
            ('Echoes of Eternity', 'Marcus Thorne', 'An epic fantasy novel following a band of misfits trying to stop a world-ending prophecy.', 'https://images.unsplash.com/photo-1541963463532-d68292c34b19?auto=format&fit=crop&q=80&w=600', 3, 3),
            ('Code Complete 3', 'Steve McConnell', 'The defining guide to software construction, updated for modern architectures.', 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&q=80&w=600', 2, 2),
            ('Digital Minimalism', 'Cal Newport', 'Choosing a focused life in a noisy world. A philosophy for technology use.', 'https://images.unsplash.com/photo-1589998059171-989d887df446?auto=format&fit=crop&q=80&w=600', 4, 4),
            ('The Pragmatic Programmer', 'David Thomas', 'Your journey to mastery. From cutting code to creating systems.', 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=600', 3, 3),
            ('Neon Gods', 'Katee Robert', 'A modern, dark retelling of the Hades and Persephone myth in a high-tech city.', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=600', 6, 6)
        ");
        echo "Books seeded.<br>";
    }

    echo "<h3>Setup Complete! You can now use the application.</h3>";

} catch (PDOException $e) {
    die("Setup failed: " . $e->getMessage());
}
?>
