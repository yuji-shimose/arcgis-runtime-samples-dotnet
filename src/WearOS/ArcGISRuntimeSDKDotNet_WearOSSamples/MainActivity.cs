using Android;
using Android.Content.PM;
using Android.Views;
using Android.Widget;
using Esri.ArcGISRuntime;
using Esri.ArcGISRuntime.Geometry;
using Esri.ArcGISRuntime.Location;
using Esri.ArcGISRuntime.Mapping;
using Esri.ArcGISRuntime.UI;
using Esri.ArcGISRuntime.UI.Controls;

namespace ArcGISRuntimeSDKDotNet_WearOSSamples;

/// <summary>
/// A Wear OS (Pixel Watch) sample: shows an ArcGIS map on a round watch screen,
/// follows the device location, and zooms with the rotating crown or on-screen buttons.
/// </summary>
[Activity(Label = "@string/app_name", MainLauncher = true, Exported = true,
    ScreenOrientation = ScreenOrientation.Portrait)]
public class MainActivity : Activity
{
    // Get an API key at https://developers.arcgis.com and paste it here. Without a key
    // the sample falls back to a public tiled basemap that needs no key.
    private const string ApiKey = "";

    private const int LocationPermissionRequestCode = 1;

    // How much one crown "notch" (scroll unit) zooms. Smaller is finer.
    private const double CrownZoomStep = 0.35;
    private const double ButtonZoomFactor = 2.0;

    private const double MinScale = 1_000;          // street level
    private const double MaxScale = 150_000_000;    // whole world

    private MapView? _mapView;
    private TextView? _statusText;

    protected override void OnCreate(Bundle? savedInstanceState)
    {
        base.OnCreate(savedInstanceState);
        SetContentView(Resource.Layout.activity_main);

        _statusText = FindViewById<TextView>(Resource.Id.status_text);

        _mapView = new MapView(this);
        FindViewById<FrameLayout>(Resource.Id.map_container)!.AddView(_mapView);

        _mapView.Map = CreateMap();
        _mapView.LocationDisplay.AutoPanMode = LocationDisplayAutoPanMode.Recenter;

        FindViewById<Button>(Resource.Id.zoom_in_button)!.Click += (_, _) => ZoomBy(1 / ButtonZoomFactor);
        FindViewById<Button>(Resource.Id.zoom_out_button)!.Click += (_, _) => ZoomBy(ButtonZoomFactor);
        FindViewById<Button>(Resource.Id.locate_button)!.Click += (_, _) => StartLocation();

        StartLocation();
    }

    private Map CreateMap()
    {
        Map map;
        if (!string.IsNullOrEmpty(ApiKey))
        {
            ArcGISRuntimeEnvironment.ApiKey = ApiKey;
            // A dark basemap saves power on the watch's OLED display.
            map = new Map(BasemapStyle.ArcGISNavigationNight);
        }
        else
        {
            map = new Map(new Basemap(new ArcGISTiledLayer(new Uri(
                "https://services.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer"))));
            ShowStatus(GetString(Resource.String.api_key_missing));
        }

        map.InitialViewpoint = new Viewpoint(new MapPoint(0, 20, SpatialReferences.Wgs84), 50_000_000);
        return map;
    }

    private void StartLocation()
    {
        if (CheckSelfPermission(Manifest.Permission.AccessFineLocation) != Permission.Granted)
        {
            RequestPermissions(
                new[] { Manifest.Permission.AccessFineLocation, Manifest.Permission.AccessCoarseLocation },
                LocationPermissionRequestCode);
            return;
        }

        _ = StartLocationAsync();
    }

    private async Task StartLocationAsync()
    {
        if (_mapView is null)
        {
            return;
        }

        try
        {
            LocationDisplay display = _mapView.LocationDisplay;
            if (display.DataSource is { Status: not LocationDataSourceStatus.Started } source)
            {
                await source.StartAsync();
            }

            display.IsEnabled = true;
            display.AutoPanMode = LocationDisplayAutoPanMode.Recenter;
            await _mapView.SetViewpointScaleAsync(10_000);
        }
        catch (Exception ex)
        {
            ShowStatus(ex.Message);
        }
    }

    public override void OnRequestPermissionsResult(int requestCode, string[] permissions, Permission[] grantResults)
    {
        base.OnRequestPermissionsResult(requestCode, permissions, grantResults);

        if (requestCode != LocationPermissionRequestCode)
        {
            return;
        }

        if (grantResults.Length > 0 && grantResults[0] == Permission.Granted)
        {
            _ = StartLocationAsync();
        }
        else
        {
            ShowStatus(GetString(Resource.String.location_denied));
        }
    }

    /// <summary>
    /// Pixel Watch's rotating crown sends scroll events from the rotary encoder.
    /// They are intercepted here so the map zooms no matter which view has focus.
    /// </summary>
    public override bool DispatchGenericMotionEvent(MotionEvent? e)
    {
        if (e is not null
            && e.Action == MotionEventActions.Scroll
            && e.IsFromSource(InputSourceType.RotaryEncoder))
        {
            // Crown clockwise gives a negative value; clockwise should zoom in.
            float delta = -e.GetAxisValue(Axis.Scroll);
            ZoomBy(Math.Pow(1 + CrownZoomStep, -delta));
            return true;
        }

        return base.DispatchGenericMotionEvent(e);
    }

    private void ZoomBy(double scaleFactor)
    {
        if (_mapView is null || double.IsNaN(_mapView.MapScale))
        {
            return;
        }

        double target = Math.Clamp(_mapView.MapScale * scaleFactor, MinScale, MaxScale);

        // SetViewpointScaleAsync zooms about the centre, so the user's position
        // stays centred while the location display is following it.
        _ = _mapView.SetViewpointScaleAsync(target);
    }

    private void ShowStatus(string message)
    {
        if (_statusText is null)
        {
            return;
        }

        _statusText.Text = message;
        _statusText.Visibility = ViewStates.Visible;
        _statusText.PostDelayed(() => _statusText.Visibility = ViewStates.Gone, 4000);
    }

    protected override void OnDestroy()
    {
        _mapView?.LocationDisplay.DataSource?.StopAsync();
        base.OnDestroy();
    }
}
