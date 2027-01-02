using UnityEngine;

public class Main : MonoBehaviour
{
    void Awake()
    {
        Debug.Log("Mivang " + Application.unityVersion);
        Data.Load(); gameObject.AddComponent<Game>();
    }
}
