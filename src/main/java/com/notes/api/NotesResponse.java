package com.notes.api;

import java.util.List;

public record NotesResponse(String source, List<Note> data) {
}
