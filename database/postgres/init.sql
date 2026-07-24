CREATE TABLE IF NOT EXISTS agenda_tags (
    id uuid PRIMARY KEY,
    name varchar(100) NOT NULL,
    color varchar(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS agenda_notes (
    id uuid PRIMARY KEY,
    note_date date NOT NULL,
    title varchar(200) NOT NULL,
    content text NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS agenda_note_tags (
    note_id uuid NOT NULL,
    tag_id uuid NOT NULL,
    CONSTRAINT pk_agenda_note_tags PRIMARY KEY (note_id, tag_id),
    CONSTRAINT fk_agenda_note_tags_notes FOREIGN KEY (note_id) REFERENCES agenda_notes (id) ON DELETE CASCADE,
    CONSTRAINT fk_agenda_note_tags_tags FOREIGN KEY (tag_id) REFERENCES agenda_tags (id) ON DELETE CASCADE
);
