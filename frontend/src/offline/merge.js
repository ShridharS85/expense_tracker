export function remoteWins(local, remote) {
    return !local || Number(remote.modifiedAt) >= Number(local.modifiedAt);
}

export function shouldAcknowledge(pending, remote) {
    return Boolean(remote) && Number(remote.modifiedAt) >= Number(pending.modifiedAt);
}
