/**
 * SavedItemsDrawer — Slide-in side panel for saved items.
 * Reusable by LyricsScroller and LiveStage.
 */
export default function SavedItemsDrawer({
    isOpen,
    onClose,
    title = 'Saved Items',
    items = [],
    loading = false,
    onSelect,
    onDelete,
    renderItem,
    emptyIcon = '📁',
    emptyMessage = 'No saved items yet'
}) {
    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 drawer-backdrop-enter"
                onClick={onClose}
            />

            {/* Panel */}
            <div className="fixed top-0 right-0 h-full w-full max-w-sm z-50 drawer-slide-enter">
                <div className="h-full glass-elevated flex flex-col border-l border-white/[0.08] shadow-2xl">
                    {/* Header */}
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                        <h2 className="text-base font-semibold text-white flex items-center gap-2">
                            <svg className="w-4 h-4 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                            </svg>
                            {title}
                        </h2>
                        <button
                            onClick={onClose}
                            className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] flex items-center justify-center text-white/50 hover:text-white transition-all"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-2">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-16 text-white/30">
                                <div className="w-8 h-8 border-2 border-violet-500/30 border-t-violet-500 rounded-full animate-spin mb-3" />
                                <p className="text-xs">Loading…</p>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="text-4xl mb-3 opacity-40">{emptyIcon}</div>
                                <p className="text-white/30 text-sm">{emptyMessage}</p>
                            </div>
                        ) : (
                            items.map((item) => (
                                <div
                                    key={item._id}
                                    className="group relative rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-violet-500/20 hover:bg-white/[0.05] transition-all duration-200"
                                >
                                    <button
                                        onClick={() => onSelect?.(item)}
                                        className="w-full text-left px-4 py-3"
                                    >
                                        {renderItem ? renderItem(item) : (
                                            <>
                                                <div className="text-sm font-medium text-white truncate">
                                                    {item.title || item.projectName || 'Untitled'}
                                                </div>
                                                <div className="text-[11px] text-white/30 mt-1">
                                                    {new Date(item.updatedAt).toLocaleDateString('en-US', {
                                                        month: 'short', day: 'numeric', year: 'numeric',
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </div>
                                            </>
                                        )}
                                    </button>

                                    {/* Delete button */}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (confirm('Delete this item?')) onDelete?.(item._id);
                                        }}
                                        className="absolute top-2 right-2 w-6 h-6 rounded-md bg-rose-500/10 hover:bg-rose-500/25 text-rose-400/60 hover:text-rose-400 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                                    >
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
