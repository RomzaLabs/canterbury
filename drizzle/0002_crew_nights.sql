CREATE TABLE `crew_night_rsvps` (
	`night_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`status` text NOT NULL,
	`source` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`night_id`, `user_id`),
	FOREIGN KEY (`night_id`) REFERENCES `crew_nights`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "crew_night_rsvps_status_check" CHECK("crew_night_rsvps"."status" in ('IN', 'OUT')),
	CONSTRAINT "crew_night_rsvps_source_check" CHECK("crew_night_rsvps"."source" in ('SITE', 'DISCORD'))
);
--> statement-breakpoint
CREATE TABLE `crew_nights` (
	`id` integer PRIMARY KEY NOT NULL,
	`starts_at` integer NOT NULL,
	`host_user_id` integer NOT NULL,
	`announced_at` integer NOT NULL,
	`discord_message_id` text,
	FOREIGN KEY (`host_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
