package com.expense.backend.dto;

import java.util.ArrayList;
import java.util.List;

public class SyncRequest {
    private List<SyncChange> changes = new ArrayList<>();

    public List<SyncChange> getChanges() { return changes; }
    public void setChanges(List<SyncChange> changes) { this.changes = changes; }
}
