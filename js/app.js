/* Khởi chạy trang web khi tải xong */
import { CoverController } from "./cover.js";

document.addEventListener("DOMContentLoaded", () => {
  CoverController.init();
  if (window.MainController) window.MainController.init();
});