CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`kind` text NOT NULL,
	`body` text NOT NULL,
	`contact` text NOT NULL,
	`created` integer NOT NULL,
	`closed` integer
);

CREATE INDEX `posts_by_time` ON `posts` (`created`);
CREATE INDEX `posts_by_owner` ON `posts` (`owner`);
CREATE TABLE `replies` (
	`id` text PRIMARY KEY NOT NULL,
	`post` text NOT NULL,
	`owner` text NOT NULL,
	`body` text NOT NULL,
	`contact` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`post`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `post_replies` ON `replies` (`post`);
CREATE INDEX `sender` ON `replies` (`owner`);
ALTER TABLE `posts` ADD `accepted` text;