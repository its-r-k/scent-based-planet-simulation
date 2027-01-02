using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

// Makes the one scene the game needs and builds it for the browser. Called from .github/workflows/unity.yml
public static class Build
{
    static string Arg(string name, string or)
    {
        var a = Environment.GetCommandLineArgs();
        for (int i = 0; i < a.Length - 1; i++) if (a[i] == name) return a[i + 1];
        return or;
    }

    public static void Web()
    {
        PlayerSettings.productName = "Mivang";
        PlayerSettings.companyName = "Mivang";
        PlayerSettings.colorSpace = ColorSpace.Linear;
        PlayerSettings.runInBackground = true;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
        PlayerSettings.WebGL.decompressionFallback = true;       // GitHub Pages does not say that a file is packed
        PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
        PlayerSettings.WebGL.dataCaching = true;
        PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Low);

        PlayerSettings.WebGL.template = "PROJECT:Mivang";
        PlayerSettings.SetGraphicsAPIs(BuildTarget.WebGL, new[] { UnityEngine.Rendering.GraphicsDeviceType.OpenGLES3 });
        PlayerSettings.SplashScreen.show = false;                // allowed on a free licence since Unity 6

        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        new GameObject("Mivang").AddComponent<Main>();
        RenderSettings.fog = true; RenderSettings.fogMode = FogMode.ExponentialSquared;   // or the build leaves fog out
        EditorSceneManager.SaveScene(scene, "Assets/Main.unity");

        var r = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { "Assets/Main.unity" },
            locationPathName = Arg("-customBuildPath", "build/WebGL/unity"),
            target = BuildTarget.WebGL,
            options = BuildOptions.None
        });
        Debug.Log($"Build: {r.summary.result}, {r.summary.totalSize >> 20} MB, {r.summary.totalErrors} errors");
        EditorApplication.Exit(r.summary.result == BuildResult.Succeeded ? 0 : 1);
    }
}

// the numbers in most of these pictures are not colours to the eye, only the photographs of walls are
public class Pictures : AssetPostprocessor
{
    void OnPreprocessTexture()
    {
        if (!assetPath.Contains("/tex/")) return;
        var t = (TextureImporter)assetImporter; t.sRGBTexture = assetPath.Contains("c_wall"); t.mipmapEnabled = true; t.wrapMode = TextureWrapMode.Repeat; t.anisoLevel = 4; t.maxTextureSize = 512;
    }
}
