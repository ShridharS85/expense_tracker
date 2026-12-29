package com.expense.backend.dto;

import java.time.Instant;
import java.util.List;

public record SyncResponse(List<SyncChange> changes, Instant syncedAt) {
}
