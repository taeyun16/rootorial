CREATE TABLE `fact_decision_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_kind` text NOT NULL,
	`item_id` text NOT NULL,
	`digest` text NOT NULL,
	`verdict` text NOT NULL,
	`note` text,
	`decided_by_user_id` text NOT NULL,
	`decided_at` integer NOT NULL,
	CONSTRAINT "fact_decision_events_item_kind_check" CHECK("fact_decision_events"."item_kind" in ('claim', 'finding')),
	CONSTRAINT "fact_decision_events_verdict_check" CHECK("fact_decision_events"."verdict" in ('confirmed', 'rejected', 'cleared'))
);
--> statement-breakpoint
CREATE INDEX `fact_decision_events_item_idx` ON `fact_decision_events` (`item_kind`,`item_id`,`id`);--> statement-breakpoint
CREATE TABLE `fact_decisions` (
	`item_kind` text NOT NULL,
	`item_id` text NOT NULL,
	`digest` text NOT NULL,
	`verdict` text NOT NULL,
	`note` text,
	`version` integer DEFAULT 1 NOT NULL,
	`decided_by_user_id` text NOT NULL,
	`decided_at` integer NOT NULL,
	PRIMARY KEY(`item_kind`, `item_id`),
	CONSTRAINT "fact_decisions_item_kind_check" CHECK("fact_decisions"."item_kind" in ('claim', 'finding')),
	CONSTRAINT "fact_decisions_verdict_check" CHECK("fact_decisions"."verdict" in ('confirmed', 'rejected')),
	CONSTRAINT "fact_decisions_version_check" CHECK("fact_decisions"."version" > 0)
);
