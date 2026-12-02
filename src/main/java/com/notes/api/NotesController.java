package com.notes.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@RestController
public class NotesController {

    private static final String CACHE_KEY = "notes:all";
    private static final Duration CACHE_TTL = Duration.ofSeconds(30);

    private static final RowMapper<Note> NOTE_ROW_MAPPER = (rs, rowNum) -> new Note(
            rs.getLong("id"),
            rs.getString("title"),
            rs.getString("body")
    );

    private final JdbcTemplate jdbcTemplate;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public NotesController(JdbcTemplate jdbcTemplate,
                           StringRedisTemplate redisTemplate,
                           ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void init() {
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS notes (
                  id SERIAL PRIMARY KEY,
                  title TEXT NOT NULL,
                  body TEXT NOT NULL
                )
                """);
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        return Map.of("status", "ok");
    }

    @PostMapping("/notes")
    public ResponseEntity<Note> createNote(@RequestBody NoteRequest request) {
        Note created = jdbcTemplate.queryForObject(
                "INSERT INTO notes (title, body) VALUES (?, ?) RETURNING id, title, body",
                NOTE_ROW_MAPPER,
                request.title(),
                request.body()
        );
        redisTemplate.delete(CACHE_KEY);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/notes")
    public NotesResponse getNotes() throws JsonProcessingException {
        String cached = redisTemplate.opsForValue().get(CACHE_KEY);
        if (cached != null) {
            List<Note> notes = objectMapper.readValue(cached, new TypeReference<>() {});
            return new NotesResponse("redis", notes);
        }

        List<Note> notes = jdbcTemplate.query(
                "SELECT id, title, body FROM notes ORDER BY id DESC",
                NOTE_ROW_MAPPER
        );
        redisTemplate.opsForValue().set(CACHE_KEY, objectMapper.writeValueAsString(notes), CACHE_TTL);
        return new NotesResponse("postgres", notes);
    }
}
