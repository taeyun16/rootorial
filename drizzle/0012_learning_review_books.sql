CREATE TABLE `learning_review_books` (
	`user_id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`reviews` text NOT NULL,
	`cursors` text NOT NULL
);
