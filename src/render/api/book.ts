export function listBookDisplay() {
  return window.electron.book.listBookDisplay();
}

export function listBookCategory() {
  return window.electron.book.listBookCategory();
}

export function openFileDialog() {
  return window.electron.book.openFileDialog();
}

export function addBook(bookDto: any) {
  return window.electron.book.addBook(bookDto);
}

export function getBooKPath(bookId: number) {
  return window.electron.book.getBooKPath(bookId);
}
