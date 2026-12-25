// 搜索只占用活动栏和侧栏，打开结果时沿用目标画布的标签。
import { Search } from "lucide-react";
import { Activity } from "../../workspace";
import { SearchSidebar } from "./Sidebar";
import "./search.css";

Activity.register({
    id: "search",
    icon: <Search size={20} aria-hidden />,
    sidebar: <SearchSidebar />,
});
