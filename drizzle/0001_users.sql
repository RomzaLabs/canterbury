CREATE TABLE `users` (
	`id` integer PRIMARY KEY NOT NULL,
	`discord_id` text NOT NULL,
	`discord_name` text,
	`rsi_handle` text,
	`membership` text DEFAULT 'NONE' NOT NULL,
	`created_at` integer NOT NULL,
	`last_login_at` integer,
	`linked_at` integer,
	CONSTRAINT "users_membership_check" CHECK("users"."membership" in ('NONE', 'AFFILIATE', 'MAIN'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_discord_id_unique` ON `users` (`discord_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_member_handle_unique` ON `users` (lower("rsi_handle")) WHERE "users"."membership" <> 'NONE';