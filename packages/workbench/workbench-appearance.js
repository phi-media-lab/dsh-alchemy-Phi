// Effective Cursor Dark colors from the local Ghostty configuration.
export const theme={
  background:'#141414',foreground:'#d4d4d4',cursor:'#d4d4d4',cursorAccent:'#141414',
  selectionBackground:'#46546a',selectionForeground:'#e4e4e4',
  black:'#242424',red:'#fc6b83',green:'#3fa266',yellow:'#d2943e',
  blue:'#81a1c1',magenta:'#b48ead',cyan:'#88c0d0',white:'#e4e4e4',
  brightBlack:'#8a8a8a',brightRed:'#fc6b83',brightGreen:'#70b489',brightYellow:'#f1b467',
  brightBlue:'#87a6c4',brightMagenta:'#b48ead',brightCyan:'#88c0d0',brightWhite:'#e4e4e4'
};

// CSS pixels. Ghostty balances the remaining fraction of a cell when a pane is resized.
export const grid={
  fontFamily:'"SF Mono", SFMono-Regular, "JetBrains Mono", Menlo, "PingFang SC", monospace',
  fontSize:12,weight:500,cellWidth:7,lineHeight:20,
  insetY:6,insetLeft:6,insetRight:8
};

export const surfaceProperties={
  '--alchemy-font':grid.fontFamily,'--alchemy-size':grid.fontSize+'px','--alchemy-weight':String(grid.weight),
  '--alchemy-cell':grid.cellWidth+'px','--alchemy-line':grid.lineHeight+'px',
  '--alchemy-inset-y':grid.insetY+'px','--alchemy-inset-left':grid.insetLeft+'px','--alchemy-inset-right':grid.insetRight+'px',
  '--alchemy-bg':theme.background,'--alchemy-fg':theme.foreground,'--alchemy-muted':theme.brightBlack,
  '--alchemy-selection':theme.selectionBackground,'--alchemy-selected-text':theme.selectionForeground,
  '--alchemy-error':theme.red,'--alchemy-link':theme.cyan,'--alchemy-raised':theme.black,'--alchemy-border':'#383838'
};
