"use strict";
const assert = require("node:assert/strict");

module.exports = async function checkField(page, selector) {
  const values = await page.locator(selector).evaluate(control => {
    const glyph = control.nextElementSibling;
    const rect = control.getBoundingClientRect();
    const arrow = glyph.getBoundingClientRect();
    const css = getComputedStyle(control);
    const center = arrow.left + arrow.width / 2;
    return {
      centered: Math.abs(arrow.top + arrow.height/2 - rect.top - rect.height/2) < 1,
      inset: (rect.right - arrow.right) / parseFloat(getComputedStyle(document.documentElement).fontSize),
      room: parseFloat(css.paddingRight) >= rect.right - arrow.left + 4,
      clickable: document.elementFromPoint(center, arrow.top + arrow.height/2) === control,
      native: css.appearance, visible: getComputedStyle(glyph).display !== "none",
      sameColor: css.color === getComputedStyle(glyph).color,
    };
  });
  assert(values.centered && values.inset >= .5 && values.inset <= .9 && values.room &&
    values.clickable && values.native === "none" && values.visible && values.sameColor,
    selector + " chevron " + JSON.stringify(values));
};
