# navi widget — press CTRL+G to search cheatsheets from anywhere
# What you already typed becomes the search
_navi_widget() {
  local selected
  selected=$(navi --print --query="$LBUFFER")
  if [[ -n "$selected" ]]; then
    LBUFFER="$selected"
  fi
  zle redisplay
}
zle -N _navi_widget
bindkey '^G' _navi_widget
