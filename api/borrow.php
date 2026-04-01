<?php
session_start();
require_once '../db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

$userId = $_SESSION['user_id'];
$pdo = getDbConnection();
$action = $_GET['action'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $bookId = $data['book_id'] ?? null;

    if (!$bookId) {
        http_response_code(400);
        echo json_encode(['error' => 'Book ID required']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        if ($action === 'borrow') {
            // Check availability
            $stmt = $pdo->prepare("SELECT available_copies FROM books WHERE id = ? FOR UPDATE");
            $stmt->execute([$bookId]);
            $book = $stmt->fetch();

            if (!$book || $book['available_copies'] <= 0) {
                throw new Exception("Book not available");
            }

            // Check if user already borrowed this exact book and hasn't returned it
            $stmt = $pdo->prepare("SELECT id FROM borrows WHERE user_id = ? AND book_id = ? AND status = 'borrowed'");
            $stmt->execute([$userId, $bookId]);
            if ($stmt->fetch()) {
                throw new Exception("You already have this book borrowed");
            }

            // Insert borrow record
            $stmt = $pdo->prepare("INSERT INTO borrows (user_id, book_id) VALUES (?, ?)");
            $stmt->execute([$userId, $bookId]);

            // Decrement copies
            $stmt = $pdo->prepare("UPDATE books SET available_copies = available_copies - 1 WHERE id = ?");
            $stmt->execute([$bookId]);

            $pdo->commit();
            echo json_encode(['success' => true, 'message' => 'Book borrowed successfully']);
            exit;
        }

        if ($action === 'return') {
            // Check if borrowed
            $stmt = $pdo->prepare("SELECT id FROM borrows WHERE user_id = ? AND book_id = ? AND status = 'borrowed'");
            $stmt->execute([$userId, $bookId]);
            $borrowRecord = $stmt->fetch();

            if (!$borrowRecord) {
                throw new Exception("You do not have this book borrowed");
            }

            // Update borrow record
            $stmt = $pdo->prepare("UPDATE borrows SET status = 'returned', return_date = CURRENT_TIMESTAMP WHERE id = ?");
            $stmt->execute([$borrowRecord['id']]);

            // Increment copies
            $stmt = $pdo->prepare("UPDATE books SET available_copies = available_copies + 1 WHERE id = ?");
            $stmt->execute([$bookId]);

            $pdo->commit();
            echo json_encode(['success' => true, 'message' => 'Book returned successfully']);
            exit;
        }

    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(400);
        echo json_encode(['error' => $e->getMessage()]);
        exit;
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if ($action === 'history') {
        try {
            // Get user's borrow history including active and returned
            $stmt = $pdo->prepare("
                SELECT b.title, b.author, b.cover_url, br.borrow_date, br.return_date, br.status, br.book_id 
                FROM borrows br 
                JOIN books b ON br.book_id = b.id 
                WHERE br.user_id = ? 
                ORDER BY br.status ASC, br.borrow_date DESC
            ");
            $stmt->execute([$userId]);
            $history = $stmt->fetchAll();
            echo json_encode($history);
            exit;
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['error' => 'Database error']);
            exit;
        }
    }
}

http_response_code(400);
echo json_encode(['error' => 'Invalid action']);
?>
