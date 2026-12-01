import { PageSideContext } from './PageSide'

export default function BookPageLeft({ children }) {
  return (
    <PageSideContext.Provider value="left">
      <div className="book-page book-page-left">
        <div className="page-corner page-corner-tl" />
        <div className="page-corner page-corner-br" />
        <div className="page-inner">
          {children}
        </div>
      </div>
    </PageSideContext.Provider>
  )
}
