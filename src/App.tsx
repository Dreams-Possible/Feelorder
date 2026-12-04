import { Frame } from "./frame/Frame";
import { programContributions } from "./programs";
import "./variables.css";
import "./App.css";

// 将内置程序的注册结果交给框架渲染。
function App() {
  return <Frame contributions={programContributions} />;
}

export default App;
