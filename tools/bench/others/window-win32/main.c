// A field, a button and a list of 5,000 rows with nothing but Windows' own controls. See ../README.md.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wchar.h>

enum { FIELD = 1, ADD, LIST, FIRST_ROWS = 5000, MOST_ROWS = 100000, LONGEST = 64, TOP = 56, ROW = 28 };
static const COLORREF ground = RGB(16, 15, 15), raised = RGB(40, 39, 38), ink = RGB(206, 205, 195);

static wchar_t (*rows)[LONGEST]; // The newest row is the last one here and the first one on the screen
static int count;
static HWND field, add, list;
static HBRUSH ground_brush, raised_brush;
static HFONT font;

static int px(HWND w, int points) { return MulDiv(points, GetDpiForWindow(w), 96); }

static void place(HWND w) {
  RECT r;
  GetClientRect(w, &r);
  int gap = px(w, 12), top = px(w, TOP), button = px(w, 72);
  MoveWindow(field, gap, gap, r.right - 3 * gap - button, top - 2 * gap, TRUE);
  MoveWindow(add, r.right - gap - button, gap, button, top - 2 * gap, TRUE);
  MoveWindow(list, 0, top, r.right, r.bottom - top, TRUE);
}

static void draw(const DRAWITEMSTRUCT *d) {
  wchar_t text[LONGEST] = L"Add";
  BOOL is_row = d->CtlID == LIST;
  if (is_row && d->itemID >= (UINT)count) return;
  if (is_row) wcscpy_s(text, LONGEST, rows[count - 1 - d->itemID]);
  RECT r = d->rcItem;
  FillRect(d->hDC, &r, is_row ? ground_brush : raised_brush);
  SelectObject(d->hDC, font);
  SetTextColor(d->hDC, ink);
  SetBkMode(d->hDC, TRANSPARENT);
  if (is_row) r.left += px(d->hwndItem, 12);
  DrawTextW(d->hDC, text, -1, &r, DT_SINGLELINE | DT_VCENTER | (is_row ? DT_LEFT : DT_CENTER));
}

static LRESULT CALLBACK on(HWND w, UINT message, WPARAM a, LPARAM b) {
  switch (message) {
  case WM_CREATE: {
    HINSTANCE self = ((CREATESTRUCTW *)b)->hInstance;
    font = CreateFontW(-px(w, 14), 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
    field = CreateWindowW(L"EDIT", L"", WS_CHILD | WS_VISIBLE | WS_TABSTOP | ES_AUTOHSCROLL, 0, 0, 0, 0, w, (HMENU)FIELD, self, 0);
    add = CreateWindowW(L"BUTTON", L"Add", WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW, 0, 0, 0, 0, w, (HMENU)ADD, self, 0);
    list = CreateWindowW(L"LISTBOX", 0, WS_CHILD | WS_VISIBLE | WS_VSCROLL | LBS_NODATA | LBS_OWNERDRAWFIXED | LBS_NOINTEGRALHEIGHT, 0, 0, 0, 0, w, (HMENU)LIST, self, 0);
    SendMessageW(field, WM_SETFONT, (WPARAM)font, 0);
    SendMessageW(field, EM_LIMITTEXT, LONGEST - 1, 0);
    SendMessageW(list, LB_SETITEMHEIGHT, 0, px(w, ROW));
    SendMessageW(list, LB_SETCOUNT, count, 0);
    return 0;
  }
  case WM_SIZE: place(w); return 0;
  case WM_DRAWITEM: draw((const DRAWITEMSTRUCT *)b); return TRUE;
  case WM_CTLCOLOREDIT: SetTextColor((HDC)a, ink); SetBkColor((HDC)a, raised); return (LRESULT)raised_brush;
  case WM_CTLCOLORLISTBOX: return (LRESULT)ground_brush;
  case WM_COMMAND:
    if (LOWORD(a) == ADD && count < MOST_ROWS && GetWindowTextLengthW(field) > 0) {
      GetWindowTextW(field, rows[count++], LONGEST);
      SetWindowTextW(field, L"");
      SendMessageW(list, LB_SETCOUNT, count, 0);
    }
    return 0;
  case WM_DESTROY: PostQuitMessage(0); return 0;
  }
  return DefWindowProcW(w, message, a, b);
}

int WINAPI wWinMain(HINSTANCE self, HINSTANCE before, PWSTR line, int show) {
  (void)before; (void)line;
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  rows = VirtualAlloc(0, MOST_ROWS * sizeof *rows, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE);
  if (!rows) return 1;
  for (; count < FIRST_ROWS; count++) {
    int n = FIRST_ROWS - count;
    swprintf_s(rows[count], LONGEST, L"Row %d, number %d", n, n * 7919 % 10007);
  }
  ground_brush = CreateSolidBrush(ground);
  raised_brush = CreateSolidBrush(raised);
  WNDCLASSW kind = {.lpfnWndProc = on, .hInstance = self, .hCursor = LoadCursorW(0, IDC_ARROW), .hbrBackground = ground_brush, .lpszClassName = L"small"};
  RegisterClassW(&kind);
  UINT dpi = GetDpiForSystem();
  RECT r = {0, 0, MulDiv(900, dpi, 96), MulDiv(600, dpi, 96)};
  AdjustWindowRectExForDpi(&r, WS_OVERLAPPEDWINDOW, FALSE, 0, dpi);
  // WS_EX_COMPOSITED: the rows appear at once and not one after the other, as in the other versions
  HWND w = CreateWindowExW(WS_EX_COMPOSITED, L"small", L"Small window", WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, r.right - r.left, r.bottom - r.top, 0, 0, self, 0);
  ShowWindow(w, show);
  for (MSG m; GetMessageW(&m, 0, 0, 0) > 0;) {
    if (IsDialogMessageW(w, &m)) continue;
    TranslateMessage(&m);
    DispatchMessageW(&m);
  }
  return 0;
}
