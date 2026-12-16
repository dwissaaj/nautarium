
use duckdb::Connection;

pub fn initialize(connection: &Connection) -> Result<(), String> {
    connection
        .execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS speakers (
                id VARCHAR PRIMARY KEY,
                audio_id VARCHAR NOT NULL,
                speaker_label VARCHAR NOT NULL,
                display_name VARCHAR,
                color VARCHAR NOT NULL DEFAULT '#3B82F6',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (audio_id, speaker_label)
            );

            CREATE TABLE IF NOT EXISTS diarization_segments (
                id VARCHAR PRIMARY KEY,
                audio_id VARCHAR NOT NULL,
                speaker_id VARCHAR NOT NULL,
                start_time DOUBLE NOT NULL,
                end_time DOUBLE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS transcript_segments (
                id VARCHAR PRIMARY KEY,
                audio_id VARCHAR NOT NULL,
                diarization_segment_id VARCHAR,
                text TEXT NOT NULL DEFAULT '',
                start_time DOUBLE NOT NULL,
                end_time DOUBLE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            "#,
        )
        .map_err(|error| {
            format!("Failed to initialize diarization tables: {error}")
        })?;

    Ok(())
}
