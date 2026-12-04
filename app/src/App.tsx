import { useEffect, useState } from 'react'
import { useStore } from './lib/store'
import { CenterProjectCard } from './components/Hero/CenterProjectCard'
import { CircularGallery } from './components/Hero/CircularGallery'
import { HeroScene } from './components/Hero/HeroScene'
import { FloatingNav } from './components/Nav/FloatingNav'
import { FeaturedProjects } from './components/Sections/FeaturedProjects'
import { FeaturedTechnologies } from './components/Sections/FeaturedTechnologies'
import { O87Footer } from './components/Footer/O87Footer'
import { Caption } from './components/UI/Caption'
import { Cursor } from './components/UI/Cursor'
import { InsideBar } from './components/UI/InsideBar'
import { Intro } from './components/UI/Intro'

export default function App() {
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const [css, setCss] = useState<HTMLElement | null>(null)
  const phase = useStore((s) => s.phase)
  useEffect(() => { document.body.dataset.phase = phase }, [phase])
  return (
    <>
      <FloatingNav />
      <main>
        <section className="stage" id="top" ref={setStage} aria-label="o87 gallery">
          <div id="css3d" ref={setCss} aria-hidden="true" />
          {stage && css ? <HeroScene stage={stage} cssHost={css} /> : null}
          <Cursor />
          <h1 className="sr">o87 Gallery</h1>
          <a className="sr" href="classic.html">Classic list view</a>
          <Intro />
          <CircularGallery />
          <Caption />
          <InsideBar />
        </section>
        <CenterProjectCard />
        <FeaturedTechnologies />
        <FeaturedProjects />
      </main>
      <O87Footer />
    </>
  )
}
