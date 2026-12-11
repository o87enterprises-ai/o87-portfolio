import rawFooter from '../../../../o87-footer/o87-footer.html?raw'

// the logos are inline data: images, so there is nothing to defer: load them eagerly so they always paint
const footerHtml = rawFooter.replaceAll(' loading="lazy"', '')

/** The official o87 footer, verbatim from o87-footer/o87-footer.html. Never reworded or restyled. Always the last element. */
export function O87Footer() {
  return (
    <>
      <span id="o87-footer-anchor" />
      <div id="contact" className="o87-footer-host" dangerouslySetInnerHTML={{ __html: footerHtml }} />
    </>
  )
}
