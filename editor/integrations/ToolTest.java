import com.intellij.tools.*;
import com.intellij.openapi.util.JDOMUtil;
import java.nio.file.*;
class ToolTest {
 public static void main(String[] args) throws Exception {
 var app=com.intellij.mock.MockApplication.setUp(com.intellij.openapi.util.Disposer.newDisposable());app.registerService(com.intellij.openapi.components.PathMacroManager.class,new com.intellij.openapi.components.PathMacroManager(null){public String expandPath(String s){return s;}});
 var p=new ToolsProcessor(){
 protected Tool createTool(){return new Tool();}
 protected ToolsGroup createToolsGroup(String s){return new ToolsGroup(s);}
 };
 var group=p.readScheme(JDOMUtil.load(Path.of("jetbrains.xml")),false);
 Tool t=(Tool)group.getElements().get(0);
 if(!t.getProgram().equals("founder-repo-check")||!t.getParameters().equals(".")||!t.getWorkingDirectory().equals("$ProjectFileDir$"))throw new AssertionError();
 var project=new com.intellij.mock.MockProject(null,app){
  public String getBasePath(){return Path.of("testproj").toAbsolutePath().toString();}
 };
 com.intellij.openapi.actionSystem.DataContext ctx=id->{System.out.println(id);if(id.equals("context.ProjectFileDirectory"))return new com.intellij.testFramework.LightVirtualFile("testproj"){public String getPath(){return project.getBasePath();}};return com.intellij.openapi.actionSystem.CommonDataKeys.PROJECT.is(id)?project:null;};
 var dir=new com.intellij.ide.macro.ProjectFileDirMacro().expand(ctx);
 if(!project.getBasePath().equals(dir))throw new AssertionError(dir);
 app.getExtensionArea().registerExtensionPoint("com.intellij.macro","com.intellij.ide.macro.Macro",com.intellij.openapi.extensions.ExtensionPoint.Kind.INTERFACE);
 app.getExtensionArea().getExtensionPoint("com.intellij.macro").registerExtension(new com.intellij.ide.macro.ProjectFileDirMacro(),app);
 app.registerService(com.intellij.ide.DataManager.class,new com.intellij.ide.impl.DataManagerImpl());
 app.registerService(com.intellij.ide.ui.IdeUiService.class,new com.intellij.ide.ui.IdeUiService());
 app.getExtensionArea().registerExtensionPoint("com.intellij.toolsCustomizer","com.intellij.tools.ToolsCustomizer",com.intellij.openapi.extensions.ExtensionPoint.Kind.INTERFACE);
 var command=t.createCommandLine(ctx);
 if(!command.getWorkDirectory().toPath().equals(Path.of(dir)))throw new AssertionError("Unexpected project directory");
 var result=new com.intellij.execution.process.CapturingProcessHandler(command).runProcess(20000);
 if(result.getExitCode()!=0||!result.getStdout().contains("missing"))throw new AssertionError(result.getStderr());
 System.out.println("IDEA_TOOL_OK");System.exit(0);
 }}
