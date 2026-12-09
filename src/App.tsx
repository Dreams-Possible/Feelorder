// 为应用框架和内置程序提供统一的显示语言。
import { Frame } from "./frame/Frame";
import { I18nProvider } from "./i18n";
import { programContributions } from "./programs";
import "./variables.css";
import "./App.css";

// 将内置程序的注册结果交给框架渲染。
function App() {
  return (
    <I18nProvider>
      <Frame contributions={programContributions} />
    </I18nProvider>
  );
}

export default App;
