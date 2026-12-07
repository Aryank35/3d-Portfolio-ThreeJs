import Footer from "./sections/Footer";
import Contact from "./sections/Contact";
import TechStack from "./sections/TechStack";
import Experience from "./sections/Experience";
import Hero from "./sections/Hero";
import ShowcaseSection from "./sections/ShowcaseSection";
import FeatureCards from "./sections/FeatureCards";
import Navbar from "./components/NavBar";
import Education from "./sections/Education";
import JourneyIntro from "./components/JourneyIntro";

const App = () => (
  <>
    <JourneyIntro />
    <Navbar />
    <Hero />
    <ShowcaseSection />
    <FeatureCards />
    <Experience />
    <Education/>
    <TechStack />
    <Contact />
    <Footer />
  </>
);

export default App;
